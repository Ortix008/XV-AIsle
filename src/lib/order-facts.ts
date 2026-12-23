/** Shopper-facing ship copy. A confirmed US supplier uses the US line. */

export const US_SUPPLIER_SHIP = "Ships from a US supplier. Tracking emailed when it ships.";
export const TRACKING_SHIP = "Tracking emailed when it ships.";

/** True until a tracking number, a shipped or delivered status, or a delivery time exists. */
export function awaitingShipment(order: {
  trackingNumber?: string | null;
  status?: string | null;
  deliveredAt?: number | null;
}) {
  return !order.trackingNumber && order.status !== "shipped" && order.status !== "delivered" && !order.deliveredAt;
}

/** Shipping-row text. After shipment, the pre-ship sentence and the tracking fallback are omitted. */
export function shippingRowLabel(facts: {
  eta?: string | null;
  carrier?: string | null;
  trackingNumber?: string | null;
  status?: string | null;
  deliveredAt?: number | null;
}) {
  if (!awaitingShipment(facts)) {
    return facts.carrier && facts.trackingNumber ? `${facts.carrier} · ${facts.trackingNumber}` : null;
  }
  return facts.eta?.trim() || TRACKING_SHIP;
}
/** Place line a shopper may see. No city, no supplier name. */
export const SHOPPER_PLACE = "Ships from a US supplier.";

const ENGINE_SHIP_SENTENCE =
  /Ships from [^.\n]{0,240} through [^.\n]{0,240}\.(?:\s*Plan on [^.\n]{0,160} days\.)?(?:\s*This is an import, not a week-of order\.)?/g;

/** Exact catalog sentence removed from shopper copy and stored descriptions. */
export const ASSEMBLED_IN_USA_SENTENCE = "Designed and assembled in the USA.";

function tidyDescription(value: string) {
  return value
    .replace(/[ \t]{2,}/g, " ")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n[ \t]+/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Keep abbreviation dots from looking like the end of a sentence. */
function protectPlaceDots(value: string) {
  return value.replace(/u\.s\.a\.?/gi, (match) => match.replaceAll(".", "\u0001")).replace(/u\.s\./gi, (match) => match.replaceAll(".", "\u0001"));
}

function sentenceIsMadeInClaim(sentence: string) {
  const flat = sentence
    .replaceAll("\u0001", " ")
    .toLowerCase()
    .replace(/[.\-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (/\bmade\s+in\b/.test(flat)) return true;
  return /\b(?:designed and )?assembled in the (?:usa|u s a|u s|us|united states)\b/.test(flat);
}

/**
 * Delete made-in sentences in any case or punctuation, including the assembled-in-the-USA sentence.
 * Stored catalog rows use this, not a replacement sentence.
 */
export function withoutAssembledInUsa(value: string) {
  const parts = protectPlaceDots(value).split(/([.!?]+)/);
  let kept = "";
  for (let index = 0; index < parts.length; index += 2) {
    const sentence = parts[index] ?? "";
    const mark = parts[index + 1] ?? "";
    if (sentenceIsMadeInClaim(sentence)) continue;
    kept += sentence + mark;
  }
  return tidyDescription(kept.replaceAll("\u0001", "."));
}

/** Drop made-in sentences and the desk engine's ship sentence, including its day plan and import clause. */
export function shopperDescription(value: string) {
  return tidyDescription(withoutAssembledInUsa(value).replace(ENGINE_SHIP_SENTENCE, ""));
}

const US_STATE_CODES = new Set([
  "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "DC", "FL", "GA", "HI", "ID", "IL", "IN", "IA",
  "KS", "KY", "LA", "ME", "MD", "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ", "NM",
  "NY", "NC", "ND", "OH", "OK", "OR", "PA", "RI", "SC", "SD", "TN", "TX", "UT", "VT", "VA", "WA",
  "WV", "WI", "WY", "PR", "VI", "GU", "AS", "MP",
]);

const US_STATE_NAMES = new Set([
  "alabama", "alaska", "arizona", "arkansas", "california", "colorado", "connecticut", "delaware",
  "district of columbia", "florida", "georgia", "hawaii", "idaho", "illinois", "indiana", "iowa",
  "kansas", "kentucky", "louisiana", "maine", "maryland", "massachusetts", "michigan", "minnesota",
  "mississippi", "missouri", "montana", "nebraska", "nevada", "new hampshire", "new jersey",
  "new mexico", "new york", "north carolina", "north dakota", "ohio", "oklahoma", "oregon",
  "pennsylvania", "rhode island", "south carolina", "south dakota", "tennessee", "texas", "utah",
  "vermont", "virginia", "washington", "west virginia", "wisconsin", "wyoming", "puerto rico",
  "guam", "american samoa", "us virgin islands", "u.s. virgin islands",
]);

export type ShipSource = {
  productId?: string | null;
  supplierName?: string | null;
  shipsFrom?: string | null;
  supplierUsConfirmed?: boolean | null;
};

/** The store itself is not a separate US supplier. */
export function isStoreSupplier(name?: string | null) {
  const letters = (name ?? "").toLowerCase().replace(/[^a-z]/g, "");
  return letters.includes("xvaisle");
}

/** A ships-from line counts as the US only when it names a US place. */
export function isUsLocation(value?: string | null) {
  const text = value?.trim() ?? "";
  if (!text) return false;
  if (/united states|\bu\.s\.a\.?\b|\bu\.s\.\b|\busa\b/i.test(text)) return true;
  const last = text.split(",").pop()?.trim() ?? "";
  if (US_STATE_CODES.has(last.toUpperCase())) return true;
  const compact = last.toLowerCase().replace(/[^a-z]/g, "");
  if (compact === "us" || compact === "usa" || compact === "unitedstates" || compact === "unitedstatesofamerica") {
    return true;
  }
  return US_STATE_NAMES.has(last.toLowerCase().replace(/\./g, ""));
}

/** The place sentence needs a real supplier, a US ships-from, and the confirmed flag. */
export function shopperMayNameUsSupplier(source?: ShipSource | null) {
  if (!source) return false;
  if (source.shipsFrom != null) return usSupplierConfirmed(source);
  return source.supplierUsConfirmed === true;
}

/** All three have to be true: a real supplier, a US ships-from, and the confirmed flag. */
export function usSupplierConfirmed(source?: ShipSource | null) {
  const name = source?.supplierName?.trim() ?? "";
  if (!name || isStoreSupplier(name)) return false;
  if (source?.supplierUsConfirmed !== true) return false;
  return isUsLocation(source?.shipsFrom);
}

export function unconfirmedShipLine(source?: ShipSource | null) {
  return usSupplierConfirmed(source) ? US_SUPPLIER_SHIP : TRACKING_SHIP;
}

/** Product page, receipts, order pages, and mail. No day window. */
export function productShipLine(
  listing: ShipSource & { supplierName: string; shipDaysMin?: number | null; shipDaysMax?: number | null },
): string {
  if (!usSupplierConfirmed(listing)) return TRACKING_SHIP;
  return TRACKING_SHIP;
}

/** Receipts, the order page, and mail. No day window. */
export function receiptShipWindow(min?: number | null, max?: number | null, source?: ShipSource | null) {
  if (typeof min === "number" || typeof max === "number" || source) return TRACKING_SHIP;
  return TRACKING_SHIP;
}

/** Arrival copy for an order. Same confirmed-supplier rule as the product page. */
export function etaFromListing(
  listing:
    | (ShipSource & { deliveryTime?: string | null; shipDaysMin?: number | null; shipDaysMax?: number | null })
    | null
    | undefined,
) {
  return receiptShipWindow(listing?.shipDaysMin, listing?.shipDaysMax, listing);
}
