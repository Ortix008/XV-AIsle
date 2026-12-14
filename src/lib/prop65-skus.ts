import { andersonBySku, visibleAndersonSkus } from "./anderson-teak";

/** Server-side gate. The client buy box receives only the boolean, not the catalog. */
export function showsTeakProp65(productId: string) {
  return Boolean(andersonBySku(productId));
}

export function teakProp65Skus() {
  return visibleAndersonSkus().map((sku) => sku.sku);
}
