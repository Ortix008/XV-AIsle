import { americanDogCents } from "./american-dog";
import { pricedTeakCents } from "./sku-price";

/** Approved own-store cents for Anderson Teak and American Dog. */
export function pricedOwnStoreCents(productId: string | null | undefined) {
  return pricedTeakCents(productId) ?? americanDogCents(productId);
}

export function isPricedOwnStoreSku(productId: string | null | undefined) {
  return pricedOwnStoreCents(productId) != null;
}
