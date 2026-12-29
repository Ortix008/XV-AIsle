/** Alpcour SKU ids. Prices stay in alpcour.ts so the client bundle can identify SKUs without cents. */
export const ALPCOUR_SKU_IDS = ["APC-FSSABK", "APC-RSSBK"] as const;

const ALPCOUR_IDS = new Set<string>(ALPCOUR_SKU_IDS);

export function isAlpcourSku(productId: string | null | undefined) {
  return Boolean(productId && ALPCOUR_IDS.has(productId));
}
