/** Alpcour SKU ids. Prices stay in alpcour.ts so the client bundle can identify SKUs without cents. */
export const ALPCOUR_SKU_IDS = ["APC-FSSABK", "APC-RSSBK"] as const;

const ALPCOUR_IDS = new Set<string>(ALPCOUR_SKU_IDS);

export function isAlpcourSku(productId: string | null | undefined) {
  return Boolean(productId && ALPCOUR_IDS.has(productId));
}

const ALPCOUR_SHORT_TITLES: Record<string, string> = {
  "APC-FSSABK": "Folding Stadium Seat, Black",
  "APC-RSSBK": "Reclining Stadium Seat, Black",
};

/** Card title for ShopGrid. Stored listing titles stay the full product name. */
export function alpcourCardTitle(productId: string | null | undefined, fallback: string) {
  if (!productId) return fallback;
  return ALPCOUR_SHORT_TITLES[productId] ?? fallback;
}
