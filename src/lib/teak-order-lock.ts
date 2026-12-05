import { andersonBySku } from "./anderson-teak";

export const TEAK_NOT_ORDERABLE = "This item isn't available to order yet.";

/** Anderson items stay out of cart and checkout until a shipping amount is on the catalog. */
export function teakOrderBlock(productId: string) {
  const sku = andersonBySku(productId);
  if (!sku || sku.shippingCents == null) {
    return sku ? TEAK_NOT_ORDERABLE : null;
  }
  return null;
}
