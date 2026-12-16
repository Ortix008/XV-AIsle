import { ANDERSON_ORDER_TRACKING, ANDERSON_SHOP_TRACKING } from "../anderson-copy";
import { andersonBySku } from "../anderson-teak";
import { checkoutOpen, shopperCheckoutRefused } from "../shop-buying";
import { pricedTeakCents } from "../sku-price";
import { etaFromListing, productShipLine, type ShipSource } from "../order-facts";

export function andersonShopHiddenFromIndex(productId: string) {
  if (pricedTeakCents(productId) != null && checkoutOpen()) return false;
  return shopperCheckoutRefused() && Boolean(andersonBySku(productId));
}

export function andersonShopRobots(productId: string) {
  if (!andersonShopHiddenFromIndex(productId)) return undefined;
  return { index: false, follow: false } as const;
}

export function shopProductShipLine(
  listing: ShipSource & { productId: string; supplierName: string; shipDaysMin?: number | null; shipDaysMax?: number | null },
) {
  if (andersonBySku(listing.productId)) return ANDERSON_SHOP_TRACKING;
  return productShipLine(listing);
}

export function shopperOrderEta(
  listing:
    | (ShipSource & { productId?: string; deliveryTime?: string | null; shipDaysMin?: number | null; shipDaysMax?: number | null })
    | null
    | undefined,
) {
  if (listing?.productId && andersonBySku(listing.productId)) return ANDERSON_ORDER_TRACKING;
  return etaFromListing(listing);
}
