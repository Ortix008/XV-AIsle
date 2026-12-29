import { ANDERSON_SKUS } from "./anderson-teak";
import { isAlpcourSku } from "./alpcour-ids";
import { TEAK_CARD_CHARGE_LINE } from "./anderson-copy";
import { QA_TEST_BANNER } from "./shelf-copy";
import { TEAK_SHIP_REFUSAL_MSG } from "./teak-copy";

export { TEAK_DESTINATION_DESK_NOTE, TEAK_DESTINATION_FLAG, teakDestinationDeskNote } from "./order-flags";

export { TEAK_CARD_CHARGE_LINE, TEAK_SECURE_CHECKOUT_LINE } from "./anderson-copy";

export const TEAK_SHIPPING_INCLUDED_LINE = "Shipping is included in the price.";

export const TEAK_EXCLUDED_ADDRESS = TEAK_SHIP_REFUSAL_MSG;

export const TEAK_PAYMENT_UNAVAILABLE_LINE = "Card payment isn't available right now. Please check back soon.";

/** Generic non-US refusal. Not used for an excluded US region. */
export const TEAK_US_ONLY_ERROR = "This store ships in the US.";

const EXCLUDED_REGIONS = new Set(["AK", "HI", "PR", "GU", "VI", "AS", "MP", "UM", "AA", "AE", "AP"]);

const REGION_NAMES: Record<string, string> = {
  alaska: "AK",
  hawaii: "HI",
  "puerto rico": "PR",
  guam: "GU",
  "virgin islands": "VI",
  "us virgin islands": "VI",
  "u s virgin islands": "VI",
  "american samoa": "AS",
  "northern mariana islands": "MP",
  "united states minor outlying islands": "UM",
  "u s minor outlying islands": "UM",
  "minor outlying islands": "UM",
  "armed forces americas": "AA",
  "armed forces europe": "AE",
  "armed forces pacific": "AP",
};

export function isAndersonTeakSku(productId: string) {
  return ANDERSON_SKUS.some((sku) => sku.sku === productId);
}

export function teakPaymentNote(charge: "test" | "live" | null, checkoutOpen: boolean) {
  if (!checkoutOpen) return null;
  switch (charge) {
    case "live":
      return TEAK_CARD_CHARGE_LINE;
    case "test":
      return QA_TEST_BANNER;
    case null:
      return TEAK_PAYMENT_UNAVAILABLE_LINE;
    default: {
      const neverCharge: never = charge;
      return neverCharge;
    }
  }
}

/** B is shown only for an open checkout whose shipping amount is exactly 0 and is not charged again. */
export function teakShippingIncludedLine(input: {
  checkoutOpen: boolean;
  shippingCents: number | null;
  addsShippingCharge: boolean;
}) {
  if (!input.checkoutOpen) return null;
  if (input.shippingCents !== 0) return null;
  if (input.addsShippingCharge) return null;
  return TEAK_SHIPPING_INCLUDED_LINE;
}

function clean(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizeCountry(value: string) {
  const cleaned = clean(value);
  if (!cleaned) return "";
  const compact = cleaned.replace(/ /g, "");
  if (
    compact === "us" ||
    compact === "usa" ||
    cleaned === "united states" ||
    cleaned === "united states of america"
  ) {
    return "US";
  }
  if (/^[a-z]{2}$/.test(cleaned)) return cleaned.toUpperCase();
  return cleaned.toUpperCase();
}

const CONTIGUOUS_REGIONS = new Set([
  "AL", "AZ", "AR", "CA", "CO", "CT", "DE", "FL", "GA", "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME", "MD", "MA",
  "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ", "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA", "RI", "SC",
  "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY", "DC",
]);

const EXCLUDED_NAME_TOKENS = Object.entries(REGION_NAMES)
  .map(([name, code]) => ({ parts: name.split(" "), code }))
  .sort((left, right) => right.parts.length - left.parts.length);

function regionTokens(value: string) {
  const cleaned = clean(value);
  if (!cleaned) return [];
  return cleaned.split(" ");
}

/** Excluded name or code as a whole token. "Michigan" does not match HI, and "Virginia" does not match Virgin Islands. */
function excludedRegionToken(tokens: string[]) {
  for (let index = 0; index < tokens.length; index += 1) {
    for (const phrase of EXCLUDED_NAME_TOKENS) {
      if (phrase.parts.length > tokens.length - index) continue;
      const matches = phrase.parts.every((part, offset) => tokens[index + offset] === part);
      if (matches) return phrase.code;
    }
    const token = tokens[index] ?? "";
    if (token.length === 2 && EXCLUDED_REGIONS.has(token.toUpperCase())) return token.toUpperCase();
  }
  return "";
}

function normalizeRegion(value: string) {
  const tokens = regionTokens(value);
  if (tokens.length === 0) return "";
  const excluded = excludedRegionToken(tokens);
  if (excluded) return excluded;
  for (let index = tokens.length - 1; index >= 0; index -= 1) {
    const token = tokens[index] ?? "";
    if (token.length === 2 && CONTIGUOUS_REGIONS.has(token.toUpperCase())) return token.toUpperCase();
  }
  return "";
}

/** Five-digit ZIP, including ZIP+4 and surrounding spaces. Null when it is not a ZIP. */
export function teakZip5(value: string) {
  const digits = value.trim().replace(/[\s-]/g, "");
  if (!/^\d{5}(?:\d{4})?$/.test(digits)) return null;
  return digits.slice(0, 5);
}

/** Excluded ZIP prefix, whatever state was typed. */
export function teakZipExcluded(value: string) {
  const zip = teakZip5(value);
  if (!zip) return false;
  if (zip === "96799") return true;
  const prefix = Number(zip.slice(0, 3));
  if (prefix >= 995 && prefix <= 999) return true;
  if (prefix === 967 || prefix === 968) return true;
  if (prefix === 6 || prefix === 7 || prefix === 9 || prefix === 8) return true;
  if (prefix === 969) return true;
  if (prefix >= 90 && prefix <= 99) return true;
  if (prefix === 340) return true;
  if (prefix >= 962 && prefix <= 966) return true;
  return false;
}

const PO_OR_MILITARY_LINE =
  /(?:\b(?:p\s*\.?\s*o\s*\.?\s*(?:box|b)|post\s+office\s+box|apo|fpo|dpo)\b|^\s*box\s+\d+\b)/i;

/** True when a street line is a PO box or an APO/FPO/DPO address. */
export function teakStreetLineRefused(line: string) {
  return PO_OR_MILITARY_LINE.test(line);
}

/** Each street line is checked on its own, so "Box 123" on line 2 is still a PO box. */
export function teakStreetLinesRefused(lines: readonly (string | null | undefined)[]) {
  return lines.some((line) => typeof line === "string" && teakStreetLineRefused(line));
}

/** Shopper message for a teak address, or null when the address can ship. */
export function teakDestinationMessage(country: string, region: string, postal = "", street = "") {
  const countryCode = normalizeCountry(country);
  if (countryCode && countryCode !== "US") return TEAK_US_ONLY_ERROR;
  if (teakStreetLineRefused(street)) return TEAK_EXCLUDED_ADDRESS;
  if (teakZipExcluded(postal)) return TEAK_EXCLUDED_ADDRESS;
  if (EXCLUDED_REGIONS.has(normalizeRegion(region))) return TEAK_EXCLUDED_ADDRESS;
  return null;
}

/** True for a non-US country or a non-contiguous / military US region. */
export function teakDestinationRefused(country: string, region: string, postal = "", street = "") {
  return teakDestinationMessage(country, region, postal, street) !== null;
}

type TeakStripeAddress = {
  country?: string | null;
  state?: string | null;
  postal_code?: string | null;
  line1?: string | null;
  line2?: string | null;
} | null | undefined;

export function teakStripeAddressRefused(address: TeakStripeAddress) {
  if (!address) return false;
  const country = address.country ?? "";
  const state = address.state ?? "";
  const postal = address.postal_code ?? "";
  const line1 = address.line1 ?? "";
  const line2 = address.line2 ?? "";
  if (!country.trim() && !state.trim() && !postal.trim() && !line1.trim() && !line2.trim()) return false;
  if (teakStreetLinesRefused([line1, line2])) return true;
  return teakDestinationRefused(country, state, postal, "");
}

/** Backstop only. Empty Stripe shipping does not flag. A matching stored address does not flag. */
export function teakStripeDestinationShouldFlag(
  productId: string,
  stored: { country: string; region: string },
  address: TeakStripeAddress,
) {
  if (!productId) return false;
  if (!address) return false;
  const country = address.country ?? "";
  const state = address.state ?? "";
  const postal = address.postal_code ?? "";
  const line1 = address.line1 ?? "";
  const line2 = address.line2 ?? "";
  if (!country.trim() && !state.trim() && !postal.trim() && !line1.trim() && !line2.trim()) return false;
  if ((isAndersonTeakSku(productId) || isAlpcourSku(productId)) && teakStripeAddressRefused(address)) return true;
  const stripeRegion = normalizeRegion(state);
  const storedRegion = normalizeRegion(stored.region);
  if (!stripeRegion || !storedRegion) return false;
  return stripeRegion !== storedRegion;
}
