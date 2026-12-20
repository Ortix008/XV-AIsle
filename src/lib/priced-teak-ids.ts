/**
 * Anderson SKUs whose price_live flag is on. Cents stay in sku-price so a
 * client card can name these SKUs without carrying the price table.
 */
export const PRICED_TEAK_SKUS = [
  "KC-033",
  "LS-024",
  "CT-4320",
  "TVL-059",
  "TB-020MS",
  "DS-3026",
  "TBF-5080R",
  "PL-001",
] as const;

const PRICED_TEAK_IDS = new Set<string>(PRICED_TEAK_SKUS);

export function isPricedTeakSku(productId: string | null | undefined) {
  return Boolean(productId && PRICED_TEAK_IDS.has(productId));
}
