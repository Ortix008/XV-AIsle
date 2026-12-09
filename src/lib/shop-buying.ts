import { showShopPrices } from "./shop-prices";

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
 * never buys without seeing a price. Stripe remains in test mode.
 */
export function shopperCheckoutRefused(): boolean {
  if (!showShopPrices()) return true;
  return !checkoutOpen();
}
