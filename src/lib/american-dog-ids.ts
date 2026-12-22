/** American Dog SKU ids. Prices stay in american-dog.ts so the client bundle can identify SKUs without cents. */
export const AMERICAN_DOG_SKU_IDS = ["AD-CP36", "AD-CP42", "AD-FCXL", "AD-RALG", "AD-RE42", "AD-RBLG"] as const;

const AMERICAN_DOG_IDS = new Set<string>(AMERICAN_DOG_SKU_IDS);

export function isAmericanDogSku(productId: string | null | undefined) {
  return Boolean(productId && AMERICAN_DOG_IDS.has(productId));
}
