import { alpcourCents, isAlpcourSku } from "../alpcour";
import { americanDogCents, isAmericanDogSku } from "../american-dog";
import { elaverixCents, isElaverixSku } from "../elaverix";
import { andersonBySku } from "../anderson-teak";
import { shopperPriceView, showShopPrices } from "../shop-prices";
import { pricedTeakCents } from "../sku-price";
import { isAndersonTeakSku } from "../teak-shopper-lines";

/** Anderson items with no shipping amount are not orderable. Everyone else is. */
export function itemOrderable(productId: string) {
  const sku = andersonBySku(productId);
  if (!sku) return true;
  return sku.shippingCents != null;
}

/**
 * The eight priced teak SKUs show a price when they can ship, even if SHOW_PRICES is unset.
 * Every other Anderson SKU stays unpriced. Other listings still follow SHOW_PRICES.
 */
export function shopperMaySeePrice(productId: string, pricesOn = showShopPrices()) {
  if (isAndersonTeakSku(productId)) {
    if (pricedTeakCents(productId) == null) return false;
    return itemOrderable(productId);
  }
  if (isAmericanDogSku(productId)) {
    return americanDogCents(productId) != null;
  }
  if (isElaverixSku(productId)) {
    return elaverixCents(productId) != null;
  }
  if (isAlpcourSku(productId)) {
    return alpcourCents(productId) != null;
  }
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
