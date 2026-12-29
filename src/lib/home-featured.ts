import { isAmericanDogSku } from "./american-dog-ids";
import { isPricedTeakSku } from "./priced-teak-ids";

export const HOME_FEATURED_ALPCOUR_SKU = "APC-FSSABK";

/**
 * Homepage "In the store" mix. /shop keeps the incoming listing order.
 * Missing slots fill from the remaining listings in that same order.
 */
export function homeFeaturedListings<T extends { productId: string }>(listings: readonly T[], limit = 4) {
  const picked: T[] = [];
  const used = new Set<string>();
  const take = (match: (item: T) => boolean) => {
    const found = listings.find((item) => !used.has(item.productId) && match(item));
    if (!found) return;
    picked.push(found);
    used.add(found.productId);
  };
  take((item) => item.productId === HOME_FEATURED_ALPCOUR_SKU);
  take((item) => isPricedTeakSku(item.productId));
  take((item) => isPricedTeakSku(item.productId));
  take((item) => isAmericanDogSku(item.productId));
  for (const item of listings) {
    if (picked.length >= limit) break;
    if (used.has(item.productId)) continue;
    picked.push(item);
    used.add(item.productId);
  }
  return picked.slice(0, limit);
}
