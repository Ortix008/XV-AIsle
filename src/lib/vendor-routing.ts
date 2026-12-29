/**
 * Paid-order vendor routing. Change a vendor here to change who is mailed
 * and whether the maker is emailed directly (auto) or the team gets a sheet (team).
 * Matching prefers the listing supplier name, then an explicit SKU, then a SKU prefix.
 */

import { ALPCOUR_SKU_IDS } from "./alpcour-ids";
import { AMERICAN_DOG_SKU_IDS } from "./american-dog-ids";
import { ANDERSON_SKUS } from "./anderson-teak";
import { COMPANY_EMAIL } from "./company";
import { ELAVERIX_SKU_IDS } from "./elaverix-ids";

export type VendorMode = "auto" | "team" | "auto_supplier";

export type VendorRoute = {
  id: string;
  name: string;
  mode: VendorMode;
  to: string;
  cc: readonly string[];
  skuPrefixes: readonly string[];
  skus: readonly string[];
  supplierNames: readonly string[];
  orderMethod: string;
  greeting: "elaverix" | "generic";
  /** Used only when mode is auto_supplier. Empty means the team sheet is sent instead. */
  supplierOrderEmail: string;
  supplierCc: readonly string[];
  /** Optional vendor-specific body. Default is the XVAISLE_ORDER_V1 sheet. */
  renderBody?: (input: {
    vendor: VendorRoute;
    order: {
      number: string;
      paidAt: number | null;
      shipToName: string;
      shipToLine1: string;
      shipToLine2: string;
      shipToCity: string;
      shipToState: string;
      shipToPostal: string;
      shipToCountry: string;
      shipToPhone?: string | null;
      rush: boolean;
      lines: {
        sku: string;
        title: string;
        qty: number;
        personalization: string | null;
        rush: boolean;
        shipDaysMax: number | null;
        supplierCostUnitCents: number | null;
      }[];
    };
    holidays?: ReadonlySet<string>;
    fallbackReason?: string | null;
    sentTo?: string | null;
  }) => string;
};

export const TEAM_ORDER_INBOX = COMPANY_EMAIL;

/** Team-mode sheet subject. Placeholders are filled by teamOrderSubject. */
export const TEAM_ORDER_SUBJECT = "[XV-AIsle ORDER] {order_number} {vendor_name}";

/** Copy sent to the team after an auto_supplier order email goes out. */
export const TEAM_ORDER_SENT_SUBJECT = "[XV-AIsle ORDER SENT] {order_number} {vendor_name}";

/** Auto supplier mail stays off when that vendor's cost plus shipping is over this many cents. */
export const AUTO_SUPPLIER_MAX_COST_CENTS = 40000;

export const UNASSIGNED_VENDOR_ID = "unassigned";

export const DEFAULT_VENDOR_ROUTES: readonly VendorRoute[] = [
  {
    id: "elaverix",
    name: "Elaverix Party Studio",
    mode: "auto",
    to: "elaverixpartystudio@gmail.com",
    cc: [COMPANY_EMAIL],
    skuPrefixes: ["EL-"],
    skus: [...ELAVERIX_SKU_IDS],
    supplierNames: ["Elaverix Party Studio"],
    orderMethod: "Email the maker with the order details.",
    greeting: "elaverix",
    supplierOrderEmail: "",
    supplierCc: [],
  },
  {
    id: "anderson-teak",
    name: "Anderson Teak",
    mode: "team",
    to: COMPANY_EMAIL,
    cc: [],
    skuPrefixes: [],
    skus: ANDERSON_SKUS.map((sku) => sku.sku),
    supplierNames: ["Anderson Teak"],
    orderMethod: "Portal order at member.andersonteak.com",
    greeting: "generic",
    supplierOrderEmail: "",
    supplierCc: [],
  },
  {
    id: "american-dog",
    name: "American Dog",
    mode: "team",
    to: COMPANY_EMAIL,
    cc: [],
    skuPrefixes: ["AD-"],
    skus: [...AMERICAN_DOG_SKU_IDS],
    supplierNames: ["American Dog"],
    orderMethod: "Portal order at the American Dog wholesale portal",
    greeting: "generic",
    supplierOrderEmail: "",
    supplierCc: [],
  },
  {
    id: "alpcour",
    name: "Alpcour",
    mode: "team",
    to: COMPANY_EMAIL,
    cc: [],
    skuPrefixes: ["APC-"],
    skus: [...ALPCOUR_SKU_IDS],
    supplierNames: ["Alpcour"],
    orderMethod: "Email order to info@alpcour.com, then pay their invoice link by card",
    greeting: "generic",
    supplierOrderEmail: "",
    supplierCc: [],
  },
  {
    id: "makerprintlab",
    name: "MakerPrintLab",
    mode: "team",
    to: COMPANY_EMAIL,
    cc: [],
    skuPrefixes: [],
    skus: [],
    supplierNames: [],
    orderMethod: "Email order with print files to team@greensprouthub.com; they invoice, pay by card",
    greeting: "generic",
    supplierOrderEmail: "",
    supplierCc: [],
  },
];

export const UNASSIGNED_VENDOR: VendorRoute = {
  id: UNASSIGNED_VENDOR_ID,
  name: "Unassigned",
  mode: "team",
  to: COMPANY_EMAIL,
  cc: [],
  skuPrefixes: [],
  skus: [],
  supplierNames: [],
  orderMethod: "Unknown",
  greeting: "generic",
  supplierOrderEmail: "",
  supplierCc: [],
};

let routeOverride: readonly VendorRoute[] | null = null;

export function vendorRoutes() {
  return routeOverride ?? DEFAULT_VENDOR_ROUTES;
}

/** Test helper. Pass null to restore the default config. */
export function setVendorRoutesForTest(routes: readonly VendorRoute[] | null) {
  routeOverride = routes;
}

export function teamOrderSubject(orderNumber: string, vendorName: string) {
  return TEAM_ORDER_SUBJECT.replace("{order_number}", orderNumber).replace("{vendor_name}", vendorName);
}

export function teamOrderSentSubject(orderNumber: string, vendorName: string) {
  return TEAM_ORDER_SENT_SUBJECT.replace("{order_number}", orderNumber).replace("{vendor_name}", vendorName);
}

function sameName(left: string, right: string) {
  return left.trim().toLowerCase() === right.trim().toLowerCase();
}

export type AutoSupplierLineCost = {
  supplierCostCents: number | null;
  supplierShippingCents: number | null;
  paidCents: number | null;
};

export type AutoSupplierDecision = { ok: true } | { ok: false; reason: string };

function knownCents(value: number | null) {
  return value != null && Number.isInteger(value) && value >= 0;
}

/** All auto_supplier guardrails. The first failure is the fallback reason. */
export function evaluateAutoSupplier(input: {
  paymentStatus: string | null;
  orderPaid: boolean;
  testMode: boolean;
  liveMode: boolean;
  supplierOrderEmail: string;
  orderHasUnassignedSku: boolean;
  orderNeedsReview: boolean;
  lines: AutoSupplierLineCost[];
}): AutoSupplierDecision {
  if (input.paymentStatus !== "paid" || !input.orderPaid) return { ok: false, reason: "not_paid" };
  if (input.testMode) return { ok: false, reason: "test_mode" };
  if (!input.liveMode) return { ok: false, reason: "not_live" };
  if (input.orderNeedsReview) return { ok: false, reason: "order_needs_review" };
  if (!input.supplierOrderEmail.trim()) return { ok: false, reason: "missing_supplier_email" };
  if (input.orderHasUnassignedSku) return { ok: false, reason: "unassigned_sku" };
  if (input.lines.length === 0) return { ok: false, reason: "cost_unknown" };
  let costTotal = 0;
  let shippingTotal = 0;
  let paidTotal = 0;
  for (const line of input.lines) {
    if (!knownCents(line.supplierCostCents) || line.supplierCostCents === 0) {
      return { ok: false, reason: "cost_unknown" };
    }
    if (!knownCents(line.supplierShippingCents)) return { ok: false, reason: "cost_unknown" };
    if (!knownCents(line.paidCents) || line.paidCents === 0) return { ok: false, reason: "cost_unknown" };
    costTotal += line.supplierCostCents ?? 0;
    shippingTotal += line.supplierShippingCents ?? 0;
    paidTotal += line.paidCents ?? 0;
  }
  if (costTotal + shippingTotal >= paidTotal) return { ok: false, reason: "cost_not_below_paid" };
  if (costTotal + shippingTotal > AUTO_SUPPLIER_MAX_COST_CENTS) return { ok: false, reason: "cost_over_limit" };
  return { ok: true };
}

/** Pick the vendor for one line. Unmatched SKUs become Unassigned. */
export function matchVendor(
  input: { sku: string; supplierName?: string | null },
  routes: readonly VendorRoute[] = vendorRoutes(),
): VendorRoute {
  const sku = input.sku.trim();
  const supplier = input.supplierName?.trim() ?? "";
  if (supplier) {
    const bySupplier = routes.find((route) => route.supplierNames.some((name) => sameName(name, supplier)));
    if (bySupplier) return bySupplier;
  }
  if (sku) {
    const bySku = routes.find((route) => route.skus.includes(sku));
    if (bySku) return bySku;
    const byPrefix = routes.find((route) => route.skuPrefixes.some((prefix) => prefix.length > 0 && sku.startsWith(prefix)));
    if (byPrefix) return byPrefix;
  }
  return UNASSIGNED_VENDOR;
}
