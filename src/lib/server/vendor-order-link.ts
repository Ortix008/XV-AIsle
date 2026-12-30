import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { formatISODate } from "../business-days";
import { isBlockedTestOrder } from "../order-flags";
import { isUnpaidStatus } from "../order-status";
import { isTestSkuId } from "../test-sku";
import {
  VENDOR_ORDER_LINK_INVALID,
  VENDOR_ORDER_LINK_TTL_MS,
  vendorOrderLinkUrl,
  type VendorOrderLinkErrorCode,
} from "../vendor-order-link";
import { makerShipByStamp, newYorkStamp } from "../vendor-order-mail";
import { matchVendor, vendorRoutes } from "../vendor-routing";
import { changed, getDb } from "./db";
import { getListing, getOrder, markShippedFromVendorLink } from "./store";

export { VENDOR_ORDER_LINK_INVALID, VENDOR_ORDER_LINK_TTL_MS, vendorOrderLinkUrl };

const TOKEN_BYTES = 32;
const ACTIVE_LINK_STATUSES = new Set(["needs_placing", "ordered"]);

export type VendorOrderLinkAudience = "maker" | "team";

export type VendorOrderLinkView = {
  orderNumber: string;
  orderDate: string;
  vendorName: string;
  shipBy: string;
  rush: boolean;
  confirmed: boolean;
  shipped: boolean;
  canConfirm: boolean;
  canTrack: boolean;
  audience: VendorOrderLinkAudience;
  shipToName: string;
  shipTo: string;
  lines: {
    sku: string;
    title: string;
    qty: number;
    personalization: string | null;
  }[];
};

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function hashesMatch(left: string, right: string) {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function audienceOf(value: string | null | undefined): VendorOrderLinkAudience {
  return value === "team" ? "team" : "maker";
}

/** Issue a new link for one order and one vendor. Previous hashes stay valid until they expire. */
export function issueVendorOrderLink(
  orderId: string,
  vendorId: string,
  now = Date.now(),
  audience: VendorOrderLinkAudience = "maker",
) {
  const token = randomBytes(TOKEN_BYTES).toString("hex");
  getDb()
    .prepare(
      `INSERT INTO order_vendor_links (token_hash, order_id, vendor_id, created_at, expires_at, revoked_at, audience)
       VALUES (?, ?, ?, ?, ?, NULL, ?)`,
    )
    .run(hashToken(token), orderId, vendorId, now, now + VENDOR_ORDER_LINK_TTL_MS, audience);
  return token;
}

export function vendorOrderLinkForMail(orderId: string, vendorId: string, audience: VendorOrderLinkAudience) {
  return vendorOrderLinkUrl(issueVendorOrderLink(orderId, vendorId, Date.now(), audience));
}

type LinkRow = {
  token_hash: string;
  order_id: string;
  vendor_id: string;
  expires_at: number;
  revoked_at: number | null;
  audience: string | null;
};

function readLink(token: string): LinkRow | null {
  if (!token || token.length < 64) return null;
  const hash = hashToken(token);
  const row = getDb()
    .prepare(
      "SELECT token_hash, order_id, vendor_id, expires_at, revoked_at, audience FROM order_vendor_links WHERE token_hash = ?",
    )
    .get(hash) as LinkRow | undefined;
  if (!row || !hashesMatch(row.token_hash, hash)) return null;
  return row;
}

function vendorIdsForOrder(orderId: string) {
  const stored = getOrder(orderId);
  if (!stored) return [];
  const lineRows = getDb()
    .prepare("SELECT product_id, sku FROM order_lines WHERE order_id = ? ORDER BY position")
    .all(orderId) as { product_id: string; sku: string }[];
  const source =
    lineRows.length > 0
      ? lineRows
      : [{ product_id: stored.productId, sku: stored.sku ?? stored.productId }];
  const ids = new Set<string>();
  for (const line of source) {
    const listing = getListing(line.product_id);
    const sku = line.sku || listing?.sku || line.product_id;
    ids.add(matchVendor({ sku, supplierName: listing?.supplierName ?? null }, vendorRoutes()).id);
  }
  return [...ids];
}

function linesForVendor(orderId: string, vendorId: string) {
  const stored = getOrder(orderId);
  if (!stored) return [];
  const lineRows = getDb()
    .prepare("SELECT product_id, sku, title, qty, personalization FROM order_lines WHERE order_id = ? ORDER BY position")
    .all(orderId) as {
    product_id: string;
    sku: string;
    title: string;
    qty: number;
    personalization: string | null;
  }[];
  const source =
    lineRows.length > 0
      ? lineRows
      : [
          {
            product_id: stored.productId,
            sku: stored.sku ?? stored.productId,
            title: stored.title ?? "Item",
            qty: stored.qty,
            personalization: stored.personalization,
          },
        ];
  return source
    .filter((line) => {
      const listing = getListing(line.product_id);
      const sku = line.sku || listing?.sku || line.product_id;
      return matchVendor({ sku, supplierName: listing?.supplierName ?? null }, vendorRoutes()).id === vendorId;
    })
    .map((line) => ({
      sku: line.sku,
      title: line.title,
      qty: line.qty,
      personalization: line.personalization,
      shipDaysMax: getListing(line.product_id)?.shipDaysMax ?? null,
    }));
}

function confirmedAt(orderId: string, vendorId: string) {
  const row = getDb()
    .prepare("SELECT confirmed_at FROM order_vendor_confirm WHERE order_id = ? AND vendor_id = ?")
    .get(orderId, vendorId) as { confirmed_at: number } | undefined;
  return row?.confirmed_at ?? null;
}

function shipAddress(order: NonNullable<ReturnType<typeof getOrder>>) {
  return [order.shipLine1, order.shipCity, order.shipRegion, order.shipPostal, order.shipCountry]
    .map((part) => part.trim())
    .filter((part) => part.length > 0)
    .join(", ");
}

function linkUsable(row: LinkRow, now: number) {
  if (row.revoked_at != null) return false;
  if (row.expires_at <= now) return false;
  return true;
}

function orderActiveForLink(order: NonNullable<ReturnType<typeof getOrder>>) {
  if (isUnpaidStatus(order.status)) return false;
  if (order.paidAt == null) return false;
  if (isTestSkuId(order.productId) || order.status === "test" || isBlockedTestOrder(order.number)) return false;
  if (order.status === "refunded" || order.status === "cancelled" || order.status === "canceled") return false;
  if (order.refundedAt) return false;
  return true;
}

function statusAllowsLinkAction(status: string) {
  return ACTIVE_LINK_STATUSES.has(status);
}

/** Read-only lookup. Invalid, expired, and revoked tokens share one empty result. */
export function viewVendorOrderLink(token: string, now = Date.now()): VendorOrderLinkView | null {
  const row = readLink(token);
  if (!row || !linkUsable(row, now)) return null;
  const order = getOrder(row.order_id);
  if (!order || !orderActiveForLink(order)) return null;
  const lines = linesForVendor(order.id, row.vendor_id);
  if (lines.length === 0) return null;
  const vendor = vendorRoutes().find((route) => route.id === row.vendor_id);
  const paidAt = order.paidAt;
  let shipBy = "Unknown";
  if (paidAt != null) {
    const rush = order.rush;
    let stamp = makerShipByStamp(paidAt, lines[0]?.shipDaysMax ?? null, undefined, rush);
    for (const line of lines.slice(1)) {
      const next = makerShipByStamp(paidAt, line.shipDaysMax, undefined, rush);
      if (stamp === "Unknown") stamp = next;
      else if (next !== "Unknown" && next < stamp) stamp = next;
    }
    shipBy = stamp === "Unknown" ? stamp : formatISODate(stamp);
  }
  const shipped = Boolean(order.shippedAt) || order.status === "shipped" || order.status === "delivered" || Boolean(order.deliveredAt);
  const severalVendors = vendorIdsForOrder(order.id).length > 1;
  const audience = audienceOf(row.audience);
  const active = statusAllowsLinkAction(order.status);
  return {
    orderNumber: order.number,
    orderDate: paidAt != null ? formatISODate(newYorkStamp(paidAt)) : "Unknown",
    vendorName: vendor?.name ?? "Vendor",
    shipBy,
    rush: order.rush,
    confirmed: confirmedAt(order.id, row.vendor_id) != null,
    shipped,
    canConfirm: audience === "maker" && active && !shipped && order.status !== "delivered",
    canTrack: active && !shipped && !severalVendors && order.status !== "delivered",
    audience,
    shipToName: order.customerName,
    shipTo: shipAddress(order),
    lines: lines.map((line) => ({
      sku: line.sku,
      title: line.title,
      qty: line.qty,
      personalization: line.personalization,
    })),
  };
}

export function confirmVendorOrderLink(token: string, now = Date.now()) {
  const view = viewVendorOrderLink(token, now);
  if (!view) return { ok: false as const, error: VENDOR_ORDER_LINK_INVALID, code: "invalid" as const };
  if (!view.canConfirm) {
    return { ok: false as const, error: VENDOR_ORDER_LINK_INVALID, code: "confirm" as const };
  }
  const row = readLink(token);
  if (!row) return { ok: false as const, error: VENDOR_ORDER_LINK_INVALID, code: "invalid" as const };
  getDb()
    .prepare(
      `INSERT INTO order_vendor_confirm (order_id, vendor_id, confirmed_at)
       VALUES (?, ?, ?)
       ON CONFLICT(order_id, vendor_id) DO NOTHING`,
    )
    .run(row.order_id, row.vendor_id, now);
  return { ok: true as const, view: viewVendorOrderLink(token, now) };
}

function trackErrorCode(error: string): VendorOrderLinkErrorCode {
  if (error === VENDOR_ORDER_LINK_INVALID) return "invalid";
  if (error === "Name the carrier.") return "carrier";
  if (error === "Add a tracking number made of letters, numbers, and dashes.") return "tracking";
  if (error.includes("more than one vendor")) return "multi";
  if (error.includes("already saved") || error.includes("already delivered")) return "shipped";
  return "closed";
}

export async function trackVendorOrderLink(token: string, carrier: string, tracking: string, now = Date.now()) {
  const view = viewVendorOrderLink(token, now);
  if (!view) return { ok: false as const, error: VENDOR_ORDER_LINK_INVALID, code: "invalid" as const };
  if (!view.canTrack) {
    const code: VendorOrderLinkErrorCode = view.shipped ? "shipped" : "closed";
    return { ok: false as const, error: VENDOR_ORDER_LINK_INVALID, code };
  }
  const row = readLink(token);
  if (!row) return { ok: false as const, error: VENDOR_ORDER_LINK_INVALID, code: "invalid" as const };
  if (vendorIdsForOrder(row.order_id).length > 1) {
    return { ok: false as const, error: "This order has more than one vendor.", code: "multi" as const };
  }
  const result = await markShippedFromVendorLink(row.order_id, carrier, tracking, {
    team: audienceOf(row.audience) === "team",
  });
  if ("error" in result) {
    return { ok: false as const, error: result.error ?? VENDOR_ORDER_LINK_INVALID, code: trackErrorCode(result.error ?? "") };
  }
  return { ok: true as const, view: viewVendorOrderLink(token, now) };
}

export function orderHasVendorConfirm(orderId: string) {
  const vendors = vendorIdsForOrder(orderId);
  if (vendors.length === 0) return false;
  for (const vendorId of vendors) {
    if (confirmedAt(orderId, vendorId) == null) return false;
    const makerLink = getDb()
      .prepare(
        "SELECT 1 AS ok FROM order_vendor_links WHERE order_id = ? AND vendor_id = ? AND audience = 'maker' LIMIT 1",
      )
      .get(orderId, vendorId) as { ok: number } | undefined;
    if (!makerLink) return false;
  }
  return true;
}

export function vendorLinkCount(orderId: string, vendorId: string) {
  const row = getDb()
    .prepare("SELECT COUNT(*) AS n FROM order_vendor_links WHERE order_id = ? AND vendor_id = ?")
    .get(orderId, vendorId) as { n: number };
  return Number(row?.n ?? 0);
}

export function revokeVendorOrderLinks(orderId: string, vendorId: string, now = Date.now()) {
  return changed(
    getDb()
      .prepare("UPDATE order_vendor_links SET revoked_at = ? WHERE order_id = ? AND vendor_id = ? AND revoked_at IS NULL")
      .run(now, orderId, vendorId),
  );
}
