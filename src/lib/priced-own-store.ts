import { alpcourCents } from "./alpcour";
import { americanDogCents } from "./american-dog";
import { elaverixCents } from "./elaverix";
import { pricedTeakCents } from "./sku-price";

/** Approved own-store cents for Anderson Teak, American Dog, Elaverix, and Alpcour. */
export function pricedOwnStoreCents(productId: string | null | undefined) {
  return pricedTeakCents(productId) ?? americanDogCents(productId) ?? elaverixCents(productId) ?? alpcourCents(productId);
}

export function isPricedOwnStoreSku(productId: string | null | undefined) {
  return pricedOwnStoreCents(productId) != null;
}
