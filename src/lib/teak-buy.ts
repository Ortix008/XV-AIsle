import { checkoutOpen, shopperCheckoutRefused } from "./shop-buying";
import { pricedTeakCents } from "./sku-price";
import { isAndersonTeakSku } from "./teak-shopper-lines";

/**
 * Product-aware checkout gate. The eight priced teak SKUs can check out when
 * CHECKOUT_OPEN is "1" even if SHOW_PRICES is unset. Every other Anderson SKU
 * stays refused. Other products keep the global price switch.
 * Server-only callers: this pulls the Anderson catalog, which must stay out of
 * the client bundle (checkout-gate keeps the product-blind shopperCheckoutRefused).
 */
export function shopperSkuCheckoutRefused(subject?: {
  productId?: string | null;
  token?: string | null;
} | null): boolean {
  if (subject && isAndersonTeakSku(subject.productId ?? "")) {
    if (pricedTeakCents(subject.productId) == null) return true;
    return !checkoutOpen();
  }
  return shopperCheckoutRefused(subject);
}
