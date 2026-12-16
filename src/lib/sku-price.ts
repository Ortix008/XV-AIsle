import { showShopPrices } from "./shop-prices";

/**
 * Approved Anderson prices, in cents. These eight are the only SKUs whose
 * price_live flag is on. They show a price when SHOW_PRICES is unset.
 */
export const PRICED_TEAK_CENTS = {
  "KC-033": 35400,
  "LS-024": 30000,
  "CT-4320": 30700,
  "TVL-059": 37500,
  "TB-020MS": 17500,
  "DS-3026": 25000,
  "TBF-5080R": 25000,
  "PL-001": 32000,
} as const;

export type PricedTeakSku = keyof typeof PRICED_TEAK_CENTS;

const PRICED_TEAK_IDS = new Set<string>(Object.keys(PRICED_TEAK_CENTS));

export function pricedTeakCents(productId: string | null | undefined) {
  if (!productId || !PRICED_TEAK_IDS.has(productId)) return null;
  return PRICED_TEAK_CENTS[productId as PricedTeakSku];
}

export function isPricedTeakSku(productId: string | null | undefined) {
  return pricedTeakCents(productId) != null;
}

/**
 * A SKU shows a price only when its flag is on and an approved price exists.
 * SHOW_PRICES unset or off hides every SKU except the priced teak list.
 */
export function skuShowsPrice(input: {
  priceLive: boolean;
  approvedCents: number | null | undefined;
  showPrices?: boolean;
  globalOffExempt?: boolean;
}) {
  if (!input.priceLive) return false;
  if (input.approvedCents == null || !Number.isInteger(input.approvedCents) || input.approvedCents <= 0) return false;
  if (input.globalOffExempt) return true;
  const pricesOn = input.showPrices ?? showShopPrices();
  return pricesOn;
}

/** Checkout stays shut while the per-SKU flag is off. */
export function skuCheckoutRefused(input: { priceLive: boolean; checkoutOpen: boolean; showPrices: boolean; globalOffExempt?: boolean; approvedCents: number | null }) {
  if (!input.priceLive) return true;
  if (!skuShowsPrice(input)) return true;
  return !input.checkoutOpen;
}
