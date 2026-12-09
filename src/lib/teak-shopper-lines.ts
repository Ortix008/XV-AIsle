import { ANDERSON_SKUS } from "./anderson-teak";
import { QA_TEST_BANNER } from "./shelf-copy";

export { TEAK_DESTINATION_DESK_NOTE, TEAK_DESTINATION_FLAG, teakDestinationDeskNote } from "./order-flags";

export const TEAK_CARD_CHARGE_LINE = "Stripe charges your card when you place your order.";

export const TEAK_SHIPPING_INCLUDED_LINE = "Shipping is included in the price.";

export const TEAK_EXCLUDED_ADDRESS =
  "Sorry, we can't ship teak to this address right now. Teak ships only to the lower 48 states, not to Alaska, Hawaii, Puerto Rico, other US territories or military (APO, FPO, DPO) addresses.";

export const TEAK_PAYMENT_UNAVAILABLE_LINE = "Card payment isn't available right now. Please check back soon.";

/** Generic non-US refusal. Not used for an excluded US region. */
export const TEAK_US_ONLY_ERROR = "This store ships in the US.";

const EXCLUDED_REGIONS = new Set(["AK", "HI", "PR", "GU", "VI", "AS", "MP", "AA", "AE", "AP"]);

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
  return value.trim().toLowerCase().replace(/\./g, "").replace(/,/g, " ").replace(/\s+/g, " ");
}

function normalizeCountry(value: string) {
  const cleaned = clean(value);
  if (!cleaned) return "";
  if (cleaned === "us" || cleaned === "usa" || cleaned === "united states" || cleaned === "united states of america") {
    return "US";
  }
  if (/^[a-z]{2}$/.test(cleaned)) return cleaned.toUpperCase();
  return cleaned.toUpperCase();
}

function normalizeRegion(value: string) {
  const cleaned = clean(value);
  if (!cleaned) return "";
  if (/^[a-z]{2}$/.test(cleaned)) return cleaned.toUpperCase();
  const named = REGION_NAMES[cleaned];
  if (named) return named;
  for (const [name, code] of Object.entries(REGION_NAMES)) {
    if (cleaned.startsWith(`${name} `) || cleaned.endsWith(` ${name}`) || cleaned.includes(` ${name} `)) return code;
  }
  return "";
}

/** Shopper message for a teak address, or null when the address can ship. */
export function teakDestinationMessage(country: string, region: string) {
  const countryCode = normalizeCountry(country);
  if (countryCode && countryCode !== "US") return TEAK_US_ONLY_ERROR;
  if (EXCLUDED_REGIONS.has(normalizeRegion(region))) return TEAK_EXCLUDED_ADDRESS;
  return null;
}

/** True for a non-US country or a non-contiguous / military US region. */
export function teakDestinationRefused(country: string, region: string) {
  return teakDestinationMessage(country, region) !== null;
}

export function teakStripeAddressRefused(address: { country?: string | null; state?: string | null } | null | undefined) {
  if (!address) return false;
  if (!`${address.country ?? ""}`.trim() && !`${address.state ?? ""}`.trim()) return false;
  return teakDestinationRefused(address.country ?? "", address.state ?? "");
}

/** Backstop only. Empty Stripe shipping does not flag. A matching stored address does not flag. */
export function teakStripeDestinationShouldFlag(
  productId: string,
  stored: { country: string; region: string },
  address: { country?: string | null; state?: string | null } | null | undefined,
) {
  if (!isAndersonTeakSku(productId)) return false;
  if (!teakStripeAddressRefused(address)) return false;
  const stripeCountry = normalizeCountry(address?.country ?? "");
  const stripeRegion = normalizeRegion(address?.state ?? "");
  const storedCountry = normalizeCountry(stored.country);
  const storedRegion = normalizeRegion(stored.region);
  return stripeCountry !== storedCountry || stripeRegion !== storedRegion;
}
