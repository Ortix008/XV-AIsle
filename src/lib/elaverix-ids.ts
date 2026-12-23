/** Elaverix SKU ids. Prices stay in elaverix.ts so the client bundle can identify SKUs without cents. */
export const ELAVERIX_SKU_IDS = [
  "EL-HC-CAKE",
  "EL-HC-CUP",
  "EL-HC-GABLE",
  "EL-HC-BUNDLE",
  "EL-LP-CAKE",
  "EL-LD-GIRL",
  "EL-LD-BOY",
] as const;

const ELAVERIX_IDS = new Set<string>(ELAVERIX_SKU_IDS);

export function isElaverixSku(productId: string | null | undefined) {
  return Boolean(productId && ELAVERIX_IDS.has(productId));
}
