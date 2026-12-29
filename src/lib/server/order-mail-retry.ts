import { isUnpaidStatus } from "../order-status";
import { isTestSkuId } from "../test-sku";
import { isElaverixSku } from "../elaverix";
import { changed, getDb } from "./db";
import { smtpConfigured } from "./mail";
import {
  sendCustomerReceipt,
  sendOpsAlert,
  sendShippedMail,
  type OpsAlertKind,
} from "./order-mail";
import { customerReceiptMailInput, getListing, getOrder, issueOrderToken } from "./store";
import { orderHasVendorConfirm } from "./vendor-order-link";

const MAX_ATTEMPTS = 5;
const STALE_CLAIM_MS = 15 * 60 * 1000;

export type ShopperMailRetryKind = "receipt" | "shipped" | `ops:${OpsAlertKind}`;

export type ShopperMailRetryPayload = {
  expectedCents?: number | null;
  paidCents?: number | null;
  alreadyPaid?: boolean;
  title?: string | null;
  supplierOrderUrl?: string | null;
};

function opsAddress() {
  return process.env.ORDER_ALERT_EMAIL?.trim() ?? "";
}

function retryableRecipient(kind: string, to: string) {
  if (!to.trim()) return false;
  if (!smtpConfigured()) return false;
  if (kind.startsWith("ops:") && !opsAddress()) return false;
  return true;
}

function orderClosed(order: NonNullable<ReturnType<typeof getOrder>>) {
  if (order.status === "refunded" || order.refundedAt) return true;
  if (order.status === "cancelled" || order.status === "canceled") return true;
  return false;
}

/** Record a failed first send. Older orders are never enrolled from a backfill scan. */
export function enrollShopperMailRetry(
  orderId: string,
  kind: ShopperMailRetryKind,
  to: string,
  payload?: ShopperMailRetryPayload,
) {
  try {
    if (!retryableRecipient(kind, to)) return;
    getDb()
      .prepare(
        `INSERT INTO order_mail_retry (
           order_id, kind, enrolled_at, attempts, claimed_at, sent_at, skip_reason,
           expected_cents, paid_cents, already_paid, title, supplier_order_url
         )
         VALUES (?, ?, ?, 0, NULL, NULL, NULL, ?, ?, ?, ?, ?)
         ON CONFLICT(order_id, kind) DO UPDATE SET
           enrolled_at = excluded.enrolled_at,
           attempts = 0,
           claimed_at = NULL,
           sent_at = NULL,
           skip_reason = NULL,
           expected_cents = excluded.expected_cents,
           paid_cents = excluded.paid_cents,
           already_paid = excluded.already_paid,
           title = excluded.title,
           supplier_order_url = excluded.supplier_order_url
         WHERE order_mail_retry.sent_at IS NOT NULL`,
      )
      .run(
        orderId,
        kind,
        Date.now(),
        payload?.expectedCents ?? null,
        payload?.paidCents ?? null,
        payload?.alreadyPaid == null ? null : payload.alreadyPaid ? 1 : 0,
        payload?.title ?? null,
        payload?.supplierOrderUrl ?? null,
      );
  } catch {
    console.error("Mail retry was not enrolled.");
  }
}

/** A later successful send of the same kind clears a pending retry. */
export function clearShopperMailRetry(orderId: string, kind: string) {
  try {
    getDb()
      .prepare(
        "UPDATE order_mail_retry SET sent_at = ?, claimed_at = NULL, skip_reason = NULL WHERE order_id = ? AND kind = ? AND sent_at IS NULL",
      )
      .run(Date.now(), orderId, kind);
  } catch {
    console.error("Mail retry was not cleared.");
  }
}

function recoverStale(now: number) {
  getDb()
    .prepare(
      `UPDATE order_mail_retry
       SET claimed_at = NULL
       WHERE sent_at IS NULL
         AND claimed_at IS NOT NULL
         AND claimed_at <= ?`,
    )
    .run(now - STALE_CLAIM_MS);
}

function claim(orderId: string, kind: string, now: number) {
  return (
    changed(
      getDb()
        .prepare(
          `UPDATE order_mail_retry
           SET claimed_at = ?, attempts = attempts + 1
           WHERE order_id = ? AND kind = ? AND sent_at IS NULL AND claimed_at IS NULL AND attempts < ?`,
        )
        .run(now, orderId, kind, MAX_ATTEMPTS),
    ) === 1
  );
}

function markSent(orderId: string, kind: string) {
  getDb()
    .prepare("UPDATE order_mail_retry SET sent_at = ?, claimed_at = NULL WHERE order_id = ? AND kind = ?")
    .run(Date.now(), orderId, kind);
}

function release(orderId: string, kind: string) {
  getDb()
    .prepare("UPDATE order_mail_retry SET claimed_at = NULL WHERE order_id = ? AND kind = ? AND sent_at IS NULL")
    .run(orderId, kind);
}

function skip(orderId: string, kind: string, reason: string) {
  getDb()
    .prepare(
      "UPDATE order_mail_retry SET skip_reason = ?, sent_at = ?, claimed_at = NULL WHERE order_id = ? AND kind = ?",
    )
    .run(reason, Date.now(), orderId, kind);
}

async function retryReceipt(orderId: string) {
  const order = getOrder(orderId);
  if (!order || isUnpaidStatus(order.status) || isTestSkuId(order.productId) || order.status === "test" || orderClosed(order)) {
    skip(orderId, "receipt", "not_retryable");
    return;
  }
  if (!order.email.trim()) {
    skip(orderId, "receipt", "missing_recipient");
    return;
  }
  const listing = getListing(order.productId);
  const token = issueOrderToken(orderId, "customer_link_hash", { retainPrevious: true });
  const mailed = await sendCustomerReceipt(customerReceiptMailInput(order, listing, token));
  if (mailed.sent) markSent(orderId, "receipt");
  else release(orderId, "receipt");
}

async function retryShipped(orderId: string) {
  const order = getOrder(orderId);
  if (!order || orderClosed(order) || !order.carrier || !order.trackingNumber) {
    skip(orderId, "shipped", "not_retryable");
    return;
  }
  if (!order.email.trim()) {
    skip(orderId, "shipped", "missing_recipient");
    return;
  }
  const token = issueOrderToken(orderId, "ship_link_hash", { retainPrevious: true });
  const mailed = await sendShippedMail({
    orderId,
    to: order.email,
    number: order.number,
    title: order.title ?? "Order",
    carrier: order.carrier,
    tracking: order.trackingNumber,
    token,
  });
  if (mailed.sent) markSent(orderId, "shipped");
  else release(orderId, "shipped");
}

async function retryOps(orderId: string, kind: string) {
  const alertKind = kind.slice(4) as OpsAlertKind;
  const order = getOrder(orderId);
  if (!order || orderClosed(order)) {
    skip(orderId, kind, "not_retryable");
    return;
  }
  if (alertKind === "reminder" && (order.status !== "needs_placing" || orderHasVendorConfirm(orderId))) {
    skip(orderId, kind, "not_retryable");
    return;
  }
  if (!opsAddress()) {
    skip(orderId, kind, "missing_recipient");
    return;
  }
  const listing = getListing(order.productId);
  const stored = shopperMailRetryRow(orderId, kind);
  const mailed = await sendOpsAlert({
    kind: alertKind,
    orderId,
    number: order.number,
    title: stored?.title ?? order.title ?? listing?.title ?? "Order",
    sku: order.sku ?? order.productId,
    qty: order.qty,
    supplierOrderUrl: stored?.supplier_order_url ?? listing?.supplierOrderUrl ?? null,
    expectedCents: stored?.expected_cents ?? null,
    paidCents: stored?.paid_cents ?? null,
    alreadyPaid: stored?.already_paid == null ? undefined : stored.already_paid === 1,
    personalization: isElaverixSku(order.productId) ? order.personalization : null,
    rush: isElaverixSku(order.productId) ? order.rush : null,
  });
  if (mailed.sent) markSent(orderId, kind);
  else release(orderId, kind);
}

/** Retry enrolled shopper and ops mail. Bounded attempts. No backfill of older orders. */
export async function sweepShopperMailRetries(now = Date.now()) {
  recoverStale(now);
  const rows = getDb()
    .prepare("SELECT order_id, kind, attempts FROM order_mail_retry WHERE sent_at IS NULL AND attempts < ?")
    .all(MAX_ATTEMPTS) as { order_id: string; kind: string; attempts: number }[];
  for (const row of rows) {
    try {
      if (!smtpConfigured()) continue;
      if (!claim(row.order_id, row.kind, now)) continue;
      if (row.kind === "receipt") await retryReceipt(row.order_id);
      else if (row.kind === "shipped") await retryShipped(row.order_id);
      else if (row.kind.startsWith("ops:")) await retryOps(row.order_id, row.kind);
      else skip(row.order_id, row.kind, "unknown_kind");
    } catch {
      release(row.order_id, row.kind);
      console.error("Mail retry did not finish.");
    }
  }
}

export function shopperMailRetryRow(orderId: string, kind: string) {
  return getDb()
    .prepare(
      `SELECT attempts, claimed_at, sent_at, skip_reason, expected_cents, paid_cents, already_paid, title, supplier_order_url
       FROM order_mail_retry WHERE order_id = ? AND kind = ?`,
    )
    .get(orderId, kind) as
    | {
        attempts: number;
        claimed_at: number | null;
        sent_at: number | null;
        skip_reason: string | null;
        expected_cents: number | null;
        paid_cents: number | null;
        already_paid: number | null;
        title: string | null;
        supplier_order_url: string | null;
      }
    | undefined;
}
