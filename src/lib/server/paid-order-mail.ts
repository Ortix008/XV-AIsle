import { isUnpaidStatus } from "../order-status";
import { isTestSkuId } from "../test-sku";
import {
  renderAutoOrderMail,
  renderTeamOrderSheet,
  type VendorMailLine,
  type VendorMailOrder,
} from "../vendor-order-mail";
import {
  TEAM_ORDER_INBOX,
  evaluateAutoSupplier,
  matchVendor,
  teamOrderSentSubject,
  vendorRoutes,
  type VendorRoute,
} from "../vendor-routing";
import { getDb } from "./db";
import { mailDeliveryUncertain, sendMail } from "./mail";
import { stripeLiveMode, stripeTestMode } from "./stripe";
import { getListing, getOrder } from "./store";
import { vendorOrderLinkForMail } from "./vendor-order-link";

const MAX_ATTEMPTS = 5;
const STALE_CLAIM_MS = 15 * 60 * 1000;

type LineRow = {
  product_id: string;
  sku: string;
  title: string;
  qty: number;
  personalization: string | null;
  rush: number;
  amount_cents: number | null;
  rush_cents: number | null;
};

type LoadedLine = VendorMailLine & {
  vendor: VendorRoute;
  supplierCostCents: number | null;
  supplierShippingCents: number | null;
  paidCents: number | null;
};

type MailMessageInput = {
  to: string;
  cc?: string[];
  replyTo?: string;
  subject: string;
  text: string;
  html?: string;
};

function recordedCost(listingCost: number | null | undefined, wholesale: number | null | undefined) {
  if (typeof listingCost === "number" && Number.isInteger(listingCost) && listingCost > 0) return listingCost;
  if (typeof wholesale === "number" && Number.isInteger(wholesale) && wholesale > 0) return wholesale;
  return null;
}

function recordedShipping(value: number | null | undefined) {
  if (typeof value === "number" && Number.isInteger(value) && value >= 0) return value;
  return null;
}

function testSubject(subject: string) {
  return stripeTestMode() ? `[TEST] ${subject}` : subject;
}

function loadOrderMail(orderId: string): { order: VendorMailOrder; lines: LoadedLine[]; flag: string | null; status: string; productId: string } | null {
  const stored = getOrder(orderId);
  if (!stored) return null;
  const raw = getDb()
    .prepare(
      `SELECT customer_name, ship_line1, ship_city, ship_region, ship_postal, ship_country, ship_phone, personalization, rush, paid_at, amount_cents, rush_cents, qty, product_id, fulfillment_flag, status
       FROM orders WHERE id = ?`,
    )
    .get(orderId) as
    | {
        customer_name: string;
        ship_line1: string;
        ship_city: string;
        ship_region: string;
        ship_postal: string;
        ship_country: string;
        ship_phone: string | null;
        personalization: string | null;
        rush: number | null;
        paid_at: number | null;
        amount_cents: number;
        rush_cents: number | null;
        qty: number;
        product_id: string;
        fulfillment_flag: string | null;
        status: string;
      }
    | undefined;
  if (!raw) return null;
  const lineRows = getDb()
    .prepare("SELECT * FROM order_lines WHERE order_id = ? ORDER BY position")
    .all(orderId) as LineRow[];
  const source =
    lineRows.length > 0
      ? lineRows
      : [
          {
            product_id: raw.product_id,
            sku: stored.sku ?? raw.product_id,
            title: stored.title ?? "Unknown",
            qty: raw.qty,
            personalization: raw.personalization,
            rush: raw.rush ?? 0,
            amount_cents: raw.amount_cents,
            rush_cents: raw.rush_cents ?? 0,
          },
        ];
  const lines: LoadedLine[] = source.map((row) => {
    const listing = getListing(row.product_id);
    const rawCost = getDb()
      .prepare("SELECT supplier_cost_cents, supplier_shipping_cents, wholesale_cost FROM listings WHERE product_id = ?")
      .get(row.product_id) as
      | { supplier_cost_cents: number | null; supplier_shipping_cents: number | null; wholesale_cost: number | null }
      | undefined;
    const sku = row.sku || listing?.sku || row.product_id;
    const vendor = matchVendor({ sku, supplierName: listing?.supplierName ?? null }, vendorRoutes());
    const cost = recordedCost(rawCost?.supplier_cost_cents, rawCost?.wholesale_cost ?? listing?.wholesaleCost);
    const shipping = rawCost ? recordedShipping(rawCost.supplier_shipping_cents) : null;
    const amount = typeof row.amount_cents === "number" ? row.amount_cents : null;
    const rushCents = typeof row.rush_cents === "number" ? row.rush_cents : 0;
    const paidCents = amount == null ? null : amount + rushCents;
    return {
      sku,
      title: row.title || listing?.title || "",
      qty: row.qty,
      personalization: row.personalization,
      rush: row.rush === 1,
      shipDaysMax: listing?.shipDaysMax ?? null,
      supplierCostUnitCents: cost,
      vendor,
      supplierCostCents: cost == null ? null : cost * row.qty,
      supplierShippingCents: shipping == null ? null : shipping * row.qty,
      paidCents,
    };
  });
  return {
    status: raw.status,
    productId: raw.product_id,
    flag: raw.fulfillment_flag?.trim() || null,
    order: {
      number: stored.number,
      paidAt: raw.paid_at,
      shipToName: raw.customer_name,
      shipToLine1: raw.ship_line1,
      shipToLine2: "",
      shipToCity: raw.ship_city,
      shipToState: raw.ship_region,
      shipToPostal: raw.ship_postal,
      shipToCountry: raw.ship_country,
      shipToPhone: raw.ship_phone,
      rush: raw.rush === 1,
      lines: lines.map((line) => ({
        sku: line.sku,
        title: line.title,
        qty: line.qty,
        personalization: line.personalization,
        rush: line.rush,
        shipDaysMax: line.shipDaysMax,
        supplierCostUnitCents: line.supplierCostUnitCents,
      })),
    },
    lines,
  };
}

function enrolled(orderId: string) {
  const row = getDb().prepare("SELECT order_id FROM order_paid_mail WHERE order_id = ?").get(orderId) as
    | { order_id: string }
    | undefined;
  return Boolean(row);
}

function claim(orderId: string, vendorId: string, kind: string) {
  try {
    getDb()
      .prepare(
        "INSERT INTO order_vendor_mail (order_id, vendor_id, kind, sent_at, claimed_at, decision, fallback_reason) VALUES (?, ?, ?, NULL, ?, NULL, NULL)",
      )
      .run(orderId, vendorId, kind, Date.now());
    return true;
  } catch {
    return false;
  }
}

function markSent(orderId: string, vendorId: string, kind: string) {
  getDb()
    .prepare("UPDATE order_vendor_mail SET sent_at = ? WHERE order_id = ? AND vendor_id = ? AND kind = ?")
    .run(Date.now(), orderId, vendorId, kind);
}

function release(orderId: string, vendorId: string, kind: string) {
  getDb()
    .prepare("DELETE FROM order_vendor_mail WHERE order_id = ? AND vendor_id = ? AND kind = ? AND sent_at IS NULL")
    .run(orderId, vendorId, kind);
}

function alreadySent(orderId: string, vendorId: string, kind: string) {
  const row = getDb()
    .prepare("SELECT sent_at FROM order_vendor_mail WHERE order_id = ? AND vendor_id = ? AND kind = ?")
    .get(orderId, vendorId, kind) as { sent_at: number | null } | undefined;
  return row?.sent_at != null;
}

function readClaim(orderId: string, vendorId: string, kind: string) {
  return getDb()
    .prepare("SELECT sent_at, claimed_at FROM order_vendor_mail WHERE order_id = ? AND vendor_id = ? AND kind = ?")
    .get(orderId, vendorId, kind) as { sent_at: number | null; claimed_at: number | null } | undefined;
}

function readDecision(orderId: string, vendorId: string) {
  return getDb()
    .prepare("SELECT decision, fallback_reason FROM order_vendor_mail WHERE order_id = ? AND vendor_id = ? AND kind = 'decision'")
    .get(orderId, vendorId) as { decision: string | null; fallback_reason: string | null } | undefined;
}

function writeDecision(orderId: string, vendorId: string, decision: string, reason: string | null) {
  getDb()
    .prepare(
      `INSERT INTO order_vendor_mail (order_id, vendor_id, kind, sent_at, claimed_at, decision, fallback_reason)
       VALUES (?, ?, 'decision', ?, NULL, ?, ?)
       ON CONFLICT(order_id, vendor_id, kind) DO NOTHING`,
    )
    .run(orderId, vendorId, Date.now(), decision, reason);
}

function forceDecision(orderId: string, vendorId: string, decision: string, reason: string | null) {
  getDb()
    .prepare(
      `INSERT INTO order_vendor_mail (order_id, vendor_id, kind, sent_at, claimed_at, decision, fallback_reason)
       VALUES (?, ?, 'decision', ?, NULL, ?, ?)
       ON CONFLICT(order_id, vendor_id, kind) DO UPDATE SET decision = excluded.decision, fallback_reason = excluded.fallback_reason`,
    )
    .run(orderId, vendorId, Date.now(), decision, reason);
}

async function deliver(orderId: string, vendorId: string, kind: string, message: MailMessageInput) {
  if (alreadySent(orderId, vendorId, kind)) return true;
  if (!claim(orderId, vendorId, kind)) return alreadySent(orderId, vendorId, kind);
  try {
    const result = await sendMail(message);
    if (!result.sent) {
      release(orderId, vendorId, kind);
      console.error("Paid order mail was not sent.");
      return false;
    }
    markSent(orderId, vendorId, kind);
    return true;
  } catch (error) {
    if (kind === "auto_supplier") {
      markUncertain(orderId, vendorId);
    } else {
      if (kind === "auto" && mailDeliveryUncertain(error)) markAutoUncertain(orderId, vendorId);
      release(orderId, vendorId, kind);
    }
    console.error("Paid order mail was not sent.");
    return false;
  }
}

function markAutoUncertain(orderId: string, vendorId: string) {
  getDb()
    .prepare("UPDATE order_vendor_mail SET uncertain = 1 WHERE order_id = ? AND vendor_id = ? AND kind = 'decision'")
    .run(orderId, vendorId);
}

function autoUncertain(orderId: string, vendorId: string) {
  const row = getDb()
    .prepare("SELECT uncertain FROM order_vendor_mail WHERE order_id = ? AND vendor_id = ? AND kind = 'decision'")
    .get(orderId, vendorId) as { uncertain: number | null } | undefined;
  return row?.uncertain === 1;
}

function duplicateNotice(orderNumber: string) {
  return `This may be a duplicate of an email we already sent for order ${orderNumber}. It is the same order, so please make it only once.`;
}

function withDuplicateWarning(message: MailMessageInput, orderNumber: string): MailMessageInput {
  const notice = duplicateNotice(orderNumber);
  return {
    ...message,
    subject: `[POSSIBLE DUPLICATE] ${message.subject}`,
    text: `${notice}\n\n${message.text}`,
    ...(message.html ? { html: `<p>${notice}</p>${message.html}` } : {}),
  };
}

function markUncertain(orderId: string, vendorId: string) {
  forceDecision(orderId, vendorId, "team", "supplier_send_uncertain");
  getDb()
    .prepare(
      "UPDATE order_vendor_mail SET sent_at = ? WHERE order_id = ? AND vendor_id = ? AND kind = 'auto_supplier' AND sent_at IS NULL",
    )
    .run(Date.now(), orderId, vendorId);
}

function vendorOrder(order: VendorMailOrder, lines: LoadedLine[]): VendorMailOrder {
  return {
    ...order,
    lines: lines.map((line) => ({
      sku: line.sku,
      title: line.title,
      qty: line.qty,
      personalization: line.personalization,
      rush: line.rush,
      shipDaysMax: line.shipDaysMax,
      supplierCostUnitCents: line.supplierCostUnitCents,
    })),
    rush: order.rush || lines.some((line) => line.rush),
  };
}

function groupsFor(lines: LoadedLine[]) {
  const groups = new Map<string, { vendor: VendorRoute; lines: LoadedLine[] }>();
  for (const line of lines) {
    const current = groups.get(line.vendor.id) ?? { vendor: line.vendor, lines: [] };
    current.lines.push(line);
    groups.set(line.vendor.id, current);
  }
  return groups;
}

function decideVendor(
  orderId: string,
  group: { vendor: VendorRoute; lines: LoadedLine[] },
  input: { paymentStatus: string | null; orderPaid: boolean; needsReview: boolean; hasUnassigned: boolean },
) {
  const existing = readDecision(orderId, group.vendor.id);
  if (existing?.decision) return existing;
  if (input.needsReview && (group.vendor.mode === "auto" || group.vendor.mode === "auto_supplier")) {
    writeDecision(orderId, group.vendor.id, "team", "order_needs_review");
    return readDecision(orderId, group.vendor.id);
  }
  if (group.vendor.mode === "auto") {
    writeDecision(orderId, group.vendor.id, "auto", null);
    return readDecision(orderId, group.vendor.id);
  }
  if (group.vendor.mode === "team") {
    writeDecision(orderId, group.vendor.id, "team", null);
    return readDecision(orderId, group.vendor.id);
  }
  const checked = evaluateAutoSupplier({
    paymentStatus: input.paymentStatus,
    orderPaid: input.orderPaid,
    testMode: stripeTestMode(),
    liveMode: stripeLiveMode(),
    supplierOrderEmail: group.vendor.supplierOrderEmail,
    orderHasUnassignedSku: input.hasUnassigned,
    orderNeedsReview: input.needsReview,
    lines: group.lines.map((line) => ({
      supplierCostCents: line.supplierCostCents,
      supplierShippingCents: line.supplierShippingCents,
      paidCents: line.paidCents,
    })),
  });
  writeDecision(orderId, group.vendor.id, checked.ok ? "auto_supplier" : "team", checked.ok ? null : checked.reason);
  return readDecision(orderId, group.vendor.id);
}

/** Record enrollment and freeze each vendor decision at the pending-to-paid transition. */
export function enrollPaidOrderMail(orderId: string, input: { paymentStatus: string | null }) {
  try {
    const stored = getOrder(orderId);
    if (!stored || isTestSkuId(stored.productId) || stored.status === "test") return;
    if (input.paymentStatus !== "paid" || stored.paidAt == null) return;
    getDb()
      .prepare("INSERT OR IGNORE INTO order_paid_mail (order_id, enrolled_at, attempts) VALUES (?, ?, 0)")
      .run(orderId, Date.now());
    const loaded = loadOrderMail(orderId);
    if (!loaded) return;
    const groups = groupsFor(loaded.lines);
    const hasUnassigned = groups.has("unassigned");
    for (const group of groups.values()) {
      decideVendor(orderId, group, {
        paymentStatus: input.paymentStatus,
        orderPaid: true,
        needsReview: Boolean(loaded.flag),
        hasUnassigned,
      });
    }
  } catch {
    console.error("Paid order mail was not enrolled.");
  }
}

function recoverStaleClaims(orderId: string, now: number) {
  const rows = getDb()
    .prepare(
      "SELECT vendor_id, kind, claimed_at FROM order_vendor_mail WHERE order_id = ? AND sent_at IS NULL AND kind != 'decision'",
    )
    .all(orderId) as { vendor_id: string; kind: string; claimed_at: number | null }[];
  for (const row of rows) {
    if (row.claimed_at == null || now - row.claimed_at < STALE_CLAIM_MS) continue;
    if (row.kind === "auto_supplier") {
      markUncertain(orderId, row.vendor_id);
      continue;
    }
    if (row.kind === "auto") markAutoUncertain(orderId, row.vendor_id);
    release(orderId, row.vendor_id, row.kind);
  }
}

function placeable(status: string) {
  return status === "needs_placing";
}

function waiting(status: string) {
  return status === "paid" || status === "fulfilling";
}

/** Send paid-order mail once per order and vendor. Failures stay off the webhook path. */
export async function notifyPaidOrderMail(orderId: string, input: { paymentStatus: string | null }) {
  try {
    if (!enrolled(orderId)) return;
    const stored = getOrder(orderId);
    if (!stored || isUnpaidStatus(stored.status) || stored.paidAt == null) return;
    if (input.paymentStatus !== "paid") return;
    if (isTestSkuId(stored.productId) || stored.status === "test") return;
    if (waiting(stored.status)) return;
    if (!placeable(stored.status)) return;
    const loaded = loadOrderMail(orderId);
    if (!loaded) return;
    recoverStaleClaims(orderId, Date.now());

    const groups = groupsFor(loaded.lines);
    const hasUnassigned = groups.has("unassigned");
    for (const group of groups.values()) {
      const slice = vendorOrder(loaded.order, group.lines);
      try {
        let decision = readDecision(orderId, group.vendor.id);
        if (!decision?.decision) {
          decision = decideVendor(orderId, group, {
            paymentStatus: input.paymentStatus,
            orderPaid: true,
            needsReview: Boolean(loaded.flag),
            hasUnassigned,
          });
        }
        if (loaded.flag && (decision?.decision === "auto" || decision?.decision === "auto_supplier")) {
          forceDecision(orderId, group.vendor.id, "team", "order_needs_review");
          decision = readDecision(orderId, group.vendor.id);
        }
        if (decision?.decision === "auto") {
          const mail = renderAutoOrderMail({
            vendor: group.vendor,
            order: slice,
            orderLink: alreadySent(orderId, group.vendor.id, "auto")
              ? null
              : vendorOrderLinkForMail(orderId, group.vendor.id, "maker"),
          });
          const outbound = stripeTestMode()
            ? {
                to: TEAM_ORDER_INBOX,
                replyTo: TEAM_ORDER_INBOX,
                subject: testSubject(mail.subject),
                text: mail.text,
                html: mail.html,
              }
            : {
                ...mail,
                replyTo: TEAM_ORDER_INBOX,
              };
          await deliver(
            orderId,
            group.vendor.id,
            "auto",
            autoUncertain(orderId, group.vendor.id) ? withDuplicateWarning(outbound, loaded.order.number) : outbound,
          );
          continue;
        }
        if (decision?.decision === "auto_supplier") {
          const sheet = renderTeamOrderSheet({
            vendor: { ...group.vendor, to: group.vendor.supplierOrderEmail, cc: group.vendor.supplierCc },
            order: slice,
            audience: "supplier",
            renderBody: group.vendor.renderBody,
          });
          const sent = await deliver(orderId, group.vendor.id, "auto_supplier", {
            to: group.vendor.supplierOrderEmail,
            cc: [...group.vendor.supplierCc],
            replyTo: TEAM_ORDER_INBOX,
            subject: sheet.subject,
            text: sheet.text,
          });
          if (sent && readDecision(orderId, group.vendor.id)?.decision === "auto_supplier") {
            const copy = renderTeamOrderSheet({
              vendor: group.vendor,
              order: slice,
              sentTo: group.vendor.supplierOrderEmail,
              audience: "supplier",
            });
            await deliver(orderId, group.vendor.id, "auto_supplier_copy", {
              to: TEAM_ORDER_INBOX,
              subject: teamOrderSentSubject(loaded.order.number, group.vendor.name),
              text: copy.text,
            });
          }
          if (readDecision(orderId, group.vendor.id)?.fallback_reason === "supplier_send_uncertain") {
            const mail = renderTeamOrderSheet({
              vendor: group.vendor,
              order: slice,
              fallbackReason: "supplier_send_uncertain",
              orderLink: alreadySent(orderId, group.vendor.id, "team")
                ? null
                : vendorOrderLinkForMail(orderId, group.vendor.id, "team"),
            });
            await deliver(orderId, group.vendor.id, "team", {
              to: TEAM_ORDER_INBOX,
              subject: testSubject(mail.subject),
              text: mail.text,
            });
          }
          continue;
        }
        const mail = renderTeamOrderSheet({
          vendor: group.vendor,
          order: slice,
          fallbackReason: decision?.fallback_reason,
          orderLink: alreadySent(orderId, group.vendor.id, "team")
            ? null
            : vendorOrderLinkForMail(orderId, group.vendor.id, "team"),
        });
        await deliver(orderId, group.vendor.id, "team", {
          to: TEAM_ORDER_INBOX,
          subject: testSubject(mail.subject),
          text: mail.text,
        });
      } catch {
        console.error("Paid order mail was not sent.");
      }
    }
  } catch {
    console.error("Paid order mail was not sent.");
  }
}

function mailComplete(orderId: string) {
  const loaded = loadOrderMail(orderId);
  if (!loaded) return true;
  if (loaded.status !== "needs_placing") return true;
  const groups = groupsFor(loaded.lines);
  for (const group of groups.values()) {
    const decision = readDecision(orderId, group.vendor.id)?.decision;
    if (decision === "auto" && !alreadySent(orderId, group.vendor.id, "auto")) return false;
    if (decision === "auto_supplier") {
      if (!alreadySent(orderId, group.vendor.id, "auto_supplier")) return false;
      if (!alreadySent(orderId, group.vendor.id, "auto_supplier_copy")) return false;
    }
    if ((decision === "team" || !decision) && !alreadySent(orderId, group.vendor.id, "team")) return false;
  }
  return true;
}

/** Retry enrolled paid-order mail. Bounded attempts. Isolated from the payout sweep. */
export async function sweepPaidOrderMail(now = Date.now()) {
  const rows = getDb()
    .prepare("SELECT order_id, attempts FROM order_paid_mail WHERE attempts < ?")
    .all(MAX_ATTEMPTS) as { order_id: string; attempts: number }[];
  for (const row of rows) {
    try {
      recoverStaleClaims(row.order_id, now);
      const stored = getOrder(row.order_id);
      if (stored && waiting(stored.status)) continue;
      if (mailComplete(row.order_id)) continue;
      getDb().prepare("UPDATE order_paid_mail SET attempts = attempts + 1 WHERE order_id = ?").run(row.order_id);
      await notifyPaidOrderMail(row.order_id, { paymentStatus: "paid" });
    } catch {
      console.error("Paid order mail was not sent.");
    }
  }
}

export function paidOrderMailClaim(orderId: string, vendorId: string, kind: string) {
  return readClaim(orderId, vendorId, kind);
}
