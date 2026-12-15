import { showShopPrices } from "./shop-prices";
import { isTestSkuId, testSkuCheckoutOpen } from "./test-sku";

/**
 * True only when CHECKOUT_OPEN is exactly "1".
 * Unset, empty, "0", "true", and every other value stay closed.
 * Same strict check as STRIPE_ALLOW_LIVE: no trim, no other spellings.
 */
export function checkoutOpen(value = process.env.CHECKOUT_OPEN) {
  return value === "1";
}

/**
 * Shopper card checkout stays closed unless that flag is on and prices are visible.
 * Hidden prices refuse checkout even when CHECKOUT_OPEN is "1", so a shopper
 * never buys without seeing a price.
 * The hidden test SKU is the only exception, and only when its env gate and token match.
 */
export function shopperCheckoutRefused(subject?: {
  productId?: string | null;
  token?: string | null;
} | null): boolean {
  if (subject && isTestSkuId(subject.productId)) {
    return !testSkuCheckoutOpen(subject.productId, subject.token);
  }
  if (!showShopPrices()) return true;
  return !checkoutOpen();
}
