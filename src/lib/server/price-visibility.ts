import { andersonBySku } from "../anderson-teak";
import { shopperPriceView, showShopPrices } from "../shop-prices";

/** Anderson items with no shipping amount are not orderable. Everyone else is. */
export function itemOrderable(productId: string) {
  const sku = andersonBySku(productId);
  if (!sku) return true;
  return sku.shippingCents != null;
}

/** Locked, or SHOW_PRICES off, means the shopper does not see a price. */
export function shopperMaySeePrice(productId: string, pricesOn = showShopPrices()) {
  return pricesOn && itemOrderable(productId);
}

export function withShopperPrice<T extends { productId: string }>(
  listing: T,
  pricesOn = showShopPrices(),
): T & { priceUnavailable?: true } {
  if (shopperMaySeePrice(listing.productId, pricesOn)) return listing;
  const hidden = shopperPriceView(listing, false) as T;
  if (pricesOn && !itemOrderable(listing.productId)) {
    return { ...hidden, priceUnavailable: true as const };
  }
  return hidden;
}
