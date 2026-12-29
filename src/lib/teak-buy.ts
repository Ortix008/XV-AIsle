import { alpcourCents, isAlpcourSku } from "./alpcour";
import { americanDogCents, isAmericanDogSku } from "./american-dog";
import { elaverixCents, isElaverixSku } from "./elaverix";
import { checkoutOpen, shopperCheckoutRefused } from "./shop-buying";
import { pricedTeakCents } from "./sku-price";
import { isAndersonTeakSku } from "./teak-shopper-lines";
import { directBrandBySku, directBrandCheckoutEligible } from "./direct-brands";
import { assayCheckoutPaused } from "./assay-live";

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
  if (subject && assayCheckoutPaused(subject.productId)) return true;
  if (subject && isAndersonTeakSku(subject.productId ?? "")) {
    if (pricedTeakCents(subject.productId) == null) return true;
    return !checkoutOpen();
  }
  if (subject && isAmericanDogSku(subject.productId ?? "")) {
    if (americanDogCents(subject.productId) == null) return true;
    return !checkoutOpen();
  }
  if (subject && isElaverixSku(subject.productId ?? "")) {
    if (elaverixCents(subject.productId) == null) return true;
    return !checkoutOpen();
  }
  if (subject && isAlpcourSku(subject.productId ?? "")) {
    if (alpcourCents(subject.productId) == null) return true;
    return !checkoutOpen();
  }
  if (subject && directBrandBySku(subject.productId ?? "")) {
    if (!directBrandCheckoutEligible(subject.productId ?? "")) return true;
    return shopperCheckoutRefused(subject);
  }
  return shopperCheckoutRefused(subject);
}
