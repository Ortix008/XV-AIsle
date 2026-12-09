import { ANDERSON_SKUS } from "./anderson-teak";
import { QA_TEST_BANNER } from "./shelf-copy";

export const TEAK_CARD_CHARGE_LINE = "Stripe charges your card when you place your order.";

export const TEAK_SHIPPING_INCLUDED_LINE = "Shipping is included in the price.";

/** Existing shopper error. Reused for a teak destination the store will not ship. */
export const TEAK_DESTINATION_ERROR = "This store ships in the US.";

export const TEAK_DESTINATION_FLAG = "destination";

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
  if (!checkoutOpen || !charge) return null;
  switch (charge) {
    case "live":
      return TEAK_CARD_CHARGE_LINE;
    case "test":
      return QA_TEST_BANNER;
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

/** True for a non-US country or a non-contiguous / military US region. */
export function teakDestinationRefused(country: string, region: string) {
  const countryCode = normalizeCountry(country);
  if (countryCode && countryCode !== "US") return true;
  const regionCode = normalizeRegion(region);
  return EXCLUDED_REGIONS.has(regionCode);
}

export function teakStripeAddressRefused(address: { country?: string | null; state?: string | null } | null | undefined) {
  if (!address) return false;
  return teakDestinationRefused(address.country ?? "", address.state ?? "");
}
