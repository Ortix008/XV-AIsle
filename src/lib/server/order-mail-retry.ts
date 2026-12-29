import { isUnpaidStatus } from "../order-status";
import { isTestSkuId } from "../test-sku";
import { etaFromListing } from "../order-facts";
import { isElaverixSku, ELAVERIX_RETURNS_LINE } from "../elaverix";
import { floridaTaxLabel } from "../florida-tax";
import { supportAddress } from "../signup-copy";
import { changed, getDb } from "./db";
import { smtpConfigured } from "./mail";
import {
  sendCustomerReceipt,
  sendOpsAlert,
  sendShippedMail,
  type OpsAlertKind,
} from "./order-mail";
import { formatOrderReturn } from "./supplier-returns";
import { getListing, getOrder, issueOrderToken } from "./store";

const MAX_ATTEMPTS = 5;
const STALE_CLAIM_MS = 15 * 60 * 1000;

export type ShopperMailRetryKind = "receipt" | "shipped" | `ops:${OpsAlertKind}`;

function opsAddress() {
  return process.env.ORDER_ALERT_EMAIL?.trim() ?? "";
}

function retryableRecipient(kind: string, to: string) {
  if (!to.trim()) return false;
  if (!smtpConfigured()) return false;
  if (kind.startsWith("ops:") && !opsAddress()) return false;
  return true;
}

/** Record a failed first send. Older orders are never enrolled from a backfill scan. */
export function enrollShopperMailRetry(orderId: string, kind: ShopperMailRetryKind, to: string) {
  try {
    if (!retryableRecipient(kind, to)) return;
    getDb()
      .prepare(
        `INSERT INTO order_mail_retry (order_id, kind, enrolled_at, attempts, claimed_at, sent_at, skip_reason)
         VALUES (?, ?, ?, 0, NULL, NULL, NULL)
         ON CONFLICT(order_id, kind) DO NOTHING`,
      )
      .run(orderId, kind, Date.now());
  } catch {
    console.error("Mail retry was not enrolled.");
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
  if (!order || isUnpaidStatus(order.status) || isTestSkuId(order.productId) || order.status === "test") {
    skip(orderId, "receipt", "not_retryable");
    return;
  }
  if (!order.email.trim()) {
    skip(orderId, "receipt", "missing_recipient");
    return;
  }
  const listing = getListing(order.productId);
  const token = issueOrderToken(orderId, "customer_link_hash");
  const mailed = await sendCustomerReceipt({
    orderId,
    to: order.email,
    number: order.number,
    title: order.title ?? listing?.title ?? "Order",
    qty: order.qty,
    amountCents: order.amountCents,
    taxCents: order.taxCents,
    rushCents: order.rushCents,
    personalization: isElaverixSku(order.productId) ? order.personalization : null,
    rush: isElaverixSku(order.productId) ? order.rush : null,
    taxLabel: order.shipCounty && order.taxCents ? floridaTaxLabel(order.shipCounty) : null,
    shipsFrom: listing?.shipsFrom ?? null,
    eta: etaFromListing(listing),
    shipDaysMin: listing?.shipDaysMin ?? 0,
    shipDaysMax: listing?.shipDaysMax ?? 0,
    supplierName: listing?.supplierName ?? null,
    supplierUsConfirmed: listing?.supplierUsConfirmed ?? false,
    token,
    productId: order.productId,
    returnAddress: isElaverixSku(order.productId)
      ? ELAVERIX_RETURNS_LINE.replaceAll("{SUPPORT_EMAIL}", supportAddress())
      : formatOrderReturn(order),
  });
  if (mailed.sent) markSent(orderId, "receipt");
  else release(orderId, "receipt");
}

async function retryShipped(orderId: string) {
  const order = getOrder(orderId);
  if (!order || !order.carrier || !order.trackingNumber) {
    skip(orderId, "shipped", "not_retryable");
    return;
  }
  if (!order.email.trim()) {
    skip(orderId, "shipped", "missing_recipient");
    return;
  }
  const token = issueOrderToken(orderId, "ship_link_hash");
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
  if (!order) {
    skip(orderId, kind, "not_retryable");
    return;
  }
  if (!opsAddress()) {
    skip(orderId, kind, "missing_recipient");
    return;
  }
  const listing = getListing(order.productId);
  const mailed = await sendOpsAlert({
    kind: alertKind,
    orderId,
    number: order.number,
    title: order.title ?? listing?.title ?? "Order",
    sku: order.sku ?? order.productId,
    qty: order.qty,
    supplierOrderUrl: listing?.supplierOrderUrl ?? null,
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
    .prepare("SELECT attempts, claimed_at, sent_at, skip_reason FROM order_mail_retry WHERE order_id = ? AND kind = ?")
    .get(orderId, kind) as
    | { attempts: number; claimed_at: number | null; sent_at: number | null; skip_reason: string | null }
    | undefined;
}
