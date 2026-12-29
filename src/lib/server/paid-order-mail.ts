import { isUnpaidStatus } from "../order-status";
import {
  renderAutoOrderMail,
  renderTeamAlert,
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
import { sendMail } from "./mail";
import { appOrigin, stripeTestMode } from "./stripe";
import { getListing, getOrder } from "./store";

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

function recordedCost(listingCost: number | null | undefined, wholesale: number | null | undefined) {
  if (typeof listingCost === "number" && Number.isInteger(listingCost) && listingCost > 0) return listingCost;
  if (typeof wholesale === "number" && Number.isInteger(wholesale) && wholesale > 0) return wholesale;
  return null;
}

function recordedShipping(value: number | null | undefined) {
  if (typeof value === "number" && Number.isInteger(value) && value >= 0) return value;
  return null;
}

function loadOrderMail(orderId: string): { order: VendorMailOrder; lines: LoadedLine[] } | null {
  const stored = getOrder(orderId);
  if (!stored) return null;
  const raw = getDb()
    .prepare(
      `SELECT customer_name, ship_line1, ship_city, ship_region, ship_postal, ship_country, personalization, rush, paid_at, amount_cents, rush_cents, qty, product_id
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
        personalization: string | null;
        rush: number | null;
        paid_at: number | null;
        amount_cents: number;
        rush_cents: number | null;
        qty: number;
        product_id: string;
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
      supplierShippingCents: shipping,
      paidCents,
    };
  });
  return {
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

function claim(orderId: string, vendorId: string, kind: string) {
  try {
    getDb()
      .prepare(
        "INSERT INTO order_vendor_mail (order_id, vendor_id, kind, sent_at, decision, fallback_reason) VALUES (?, ?, ?, NULL, NULL, NULL)",
      )
      .run(orderId, vendorId, kind);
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

function readDecision(orderId: string, vendorId: string) {
  return getDb()
    .prepare("SELECT decision, fallback_reason FROM order_vendor_mail WHERE order_id = ? AND vendor_id = ? AND kind = 'decision'")
    .get(orderId, vendorId) as { decision: string | null; fallback_reason: string | null } | undefined;
}

function writeDecision(orderId: string, vendorId: string, decision: string, reason: string | null) {
  getDb()
    .prepare(
      `INSERT INTO order_vendor_mail (order_id, vendor_id, kind, sent_at, decision, fallback_reason)
       VALUES (?, ?, 'decision', ?, ?, ?)
       ON CONFLICT(order_id, vendor_id, kind) DO NOTHING`,
    )
    .run(orderId, vendorId, Date.now(), decision, reason);
}

async function deliver(orderId: string, vendorId: string, kind: string, message: { to: string; cc?: string[]; subject: string; text: string; html?: string }) {
  if (alreadySent(orderId, vendorId, kind)) return;
  claim(orderId, vendorId, kind);
  if (alreadySent(orderId, vendorId, kind)) return;
  try {
    const result = await sendMail(message);
    if (!result.sent) {
      release(orderId, vendorId, kind);
      console.error("Paid order mail was not sent.");
      return;
    }
    markSent(orderId, vendorId, kind);
  } catch {
    release(orderId, vendorId, kind);
    console.error("Paid order mail was not sent.");
  }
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

/** Send paid-order mail once per order and vendor. Failures stay off the webhook path. */
export async function notifyPaidOrderMail(orderId: string, input: { paymentStatus: string | null }) {
  try {
    const stored = getOrder(orderId);
    if (!stored || isUnpaidStatus(stored.status) || stored.paidAt == null) return;
    if (input.paymentStatus !== "paid") return;
    const loaded = loadOrderMail(orderId);
    if (!loaded) return;
    const deskUrl = `${appOrigin()}/orders`;
    const alert = renderTeamAlert({ order: loaded.order, deskUrl });
    await deliver(orderId, "team", "alert", { to: TEAM_ORDER_INBOX, subject: alert.subject, text: alert.text });

    const groups = new Map<string, { vendor: VendorRoute; lines: LoadedLine[] }>();
    for (const line of loaded.lines) {
      const current = groups.get(line.vendor.id) ?? { vendor: line.vendor, lines: [] };
      current.lines.push(line);
      groups.set(line.vendor.id, current);
    }
    const hasUnassigned = groups.has("unassigned");

    for (const group of groups.values()) {
      const slice = vendorOrder(loaded.order, group.lines);
      try {
        switch (group.vendor.mode) {
          case "auto": {
            const mail = renderAutoOrderMail({ vendor: group.vendor, order: slice });
            await deliver(orderId, group.vendor.id, "auto", mail);
            break;
          }
          case "team": {
            const mail = renderTeamOrderSheet({ vendor: group.vendor, order: slice });
            await deliver(orderId, group.vendor.id, "team", mail);
            break;
          }
          case "auto_supplier": {
            let decision = readDecision(orderId, group.vendor.id);
            if (!decision) {
              const checked = evaluateAutoSupplier({
                paymentStatus: input.paymentStatus,
                orderPaid: stored.paidAt != null && !isUnpaidStatus(stored.status),
                testMode: stripeTestMode(),
                supplierOrderEmail: group.vendor.supplierOrderEmail,
                orderHasUnassignedSku: hasUnassigned,
                lines: group.lines.map((line) => ({
                  supplierCostCents: line.supplierCostCents,
                  supplierShippingCents: line.supplierShippingCents,
                  paidCents: line.paidCents,
                })),
              });
              writeDecision(
                orderId,
                group.vendor.id,
                checked.ok ? "auto_supplier" : "team",
                checked.ok ? null : checked.reason,
              );
              decision = readDecision(orderId, group.vendor.id);
            }
            if (decision?.decision === "auto_supplier") {
              const sheet = renderTeamOrderSheet({
                vendor: { ...group.vendor, to: group.vendor.supplierOrderEmail, cc: group.vendor.supplierCc },
                order: slice,
                renderBody: group.vendor.renderBody,
              });
              await deliver(orderId, group.vendor.id, "auto_supplier", {
                to: group.vendor.supplierOrderEmail,
                cc: [...group.vendor.supplierCc],
                subject: sheet.subject,
                text: sheet.text,
              });
              const copy = renderTeamOrderSheet({
                vendor: group.vendor,
                order: slice,
                sentTo: group.vendor.supplierOrderEmail,
                renderBody: group.vendor.renderBody,
              });
              await deliver(orderId, group.vendor.id, "auto_supplier_copy", {
                to: TEAM_ORDER_INBOX,
                subject: teamOrderSentSubject(loaded.order.number, group.vendor.name),
                text: copy.text,
              });
            } else {
              const mail = renderTeamOrderSheet({
                vendor: group.vendor,
                order: slice,
                fallbackReason: decision?.fallback_reason ?? "cost_unknown",
                renderBody: group.vendor.renderBody,
              });
              await deliver(orderId, group.vendor.id, "team", mail);
            }
            break;
          }
          default: {
            const _never: never = group.vendor.mode;
            return _never;
          }
        }
      } catch {
        console.error("Paid order mail was not sent.");
      }
    }
  } catch {
    console.error("Paid order mail was not sent.");
  }
}
