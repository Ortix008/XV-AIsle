import { STORE_HOST } from "@/lib/domain";
import { soldOutByProduct } from "@/lib/server/inventory";
import { publicListing } from "@/lib/server/order-view";
import { ensureStarterShelf, isSampleListing, listedOnGrid } from "@/lib/server/starter-shelf";
import { listPublished } from "@/lib/server/store";
import { appOrigin } from "@/lib/server/stripe";
import { shopperSkuCheckoutRefused } from "@/lib/teak-buy";
import { shopperCheckoutClosed } from "@/lib/shop-checkout";
import { shopperListingOmitted } from "@/lib/shop-public";
import { hasRealProductPhoto } from "@/lib/shop-photo";
import { itemOrderable, shopperMaySeePrice } from "@/lib/server/price-visibility";
import { showShopPrices } from "@/lib/shop-prices";

export function GET() {
  ensureStarterShelf();
  const origin = appOrigin();
  const listings = listPublished()
    .filter(listedOnGrid)
    .filter((listing) => hasRealProductPhoto(listing.image))
    .filter((listing) => !shopperListingOmitted(listing));
  const soldOut = soldOutByProduct(listings.map((listing) => listing.productId));
  const pricesOn = showShopPrices();
  const products = listings.map((listing) => {
    const page = publicListing(listing, isSampleListing(listing));
    return {
      id: page.productId,
      title: page.title,
      description: page.description,
      ...(shopperMaySeePrice(page.productId, pricesOn) ? { price: (page.priceCents / 100).toFixed(2), currency: "USD" } : {}),
      link: `${origin}/shop/${page.productId}`,
      image: page.image ? `${origin}${page.image}` : "",
      availability:
        soldOut.get(page.productId) ||
        shopperCheckoutClosed(listing) ||
        shopperSkuCheckoutRefused({ productId: page.productId }) ||
        !itemOrderable(page.productId)
          ? "out of stock"
          : "in stock",
      brand: page.supplierName,
      shelf: page.shelf,
    };
  });
  return Response.json({
    domain: STORE_HOST,
    store: `${origin}/shop`,
    catalog: `${origin}/api/store/catalog`,
    checkout: "The buyer pays on xvaisle.com through Stripe.",
    products,
  });
}
