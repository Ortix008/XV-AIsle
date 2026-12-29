import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { AislePicks, type AislePick } from "@/components/aisle-picks";
import { AmericanDogProduct } from "@/components/american-dog-product";
import { ElaverixProduct } from "@/components/elaverix-product";
import { AlpcourProduct } from "@/components/alpcour-product";
import { AndersonProduct } from "@/components/anderson-product";
import { ProductBuy } from "@/components/product-buy";
import { ShopFrame } from "@/components/shop-frame";
import { money } from "@/lib/money";
import { usSupplierConfirmed } from "@/lib/order-facts";
import { andersonShopRobots, shopProductShipLine } from "@/lib/server/anderson-window";
import { accountFromToken } from "@/lib/server/accounts";
import { readShopStock, releaseHeldStock, soldOutByProduct } from "@/lib/server/inventory";
import { publicListing } from "@/lib/server/order-view";
import { isOperatorAccount } from "@/lib/server/require-operator";
import { SESSION_COOKIE } from "@/lib/server/session-cookie";
import { ensureStarterShelf, isSampleListing, listedOnGrid, sampleProductReturnNote, visibleOnShop } from "@/lib/server/starter-shelf";
import { isHeldSample } from "@/lib/shelf-holds";
import { comingSoonListing } from "@/lib/supplier-confirm";
import { returnCopyForListing } from "@/lib/server/supplier-returns";
import { getListing, listPublished, listingLoss } from "@/lib/server/store";
import { publicSiteUrl } from "@/lib/config/env";
import { shopperListingOmitted } from "@/lib/shop-public";
import { hasRealProductPhoto } from "@/lib/shop-photo";
import { itemOrderable, shopperMaySeePrice, withShopperPrice } from "@/lib/server/price-visibility";
import { productShopperJsonLd, showShopPrices } from "@/lib/shop-prices";
import { americanDogBySku } from "@/lib/american-dog";
import { elaverixBySku } from "@/lib/elaverix";
import { alpcourBySku } from "@/lib/alpcour";
import { andersonBySku, andersonProductPath } from "@/lib/anderson-teak";
import { shopCanonicalPath } from "@/lib/direct-brands";
import { productOgImage } from "@/lib/product-og";
import { checkoutGate } from "@/lib/checkout-gate";
import { shopperSkuCheckoutRefused } from "@/lib/teak-buy";
import { pricedOwnStoreCents } from "@/lib/priced-own-store";
import { showsTeakProp65 } from "@/lib/prop65-skus";
import { buyerShareHref, resellerShareHref } from "@/lib/x-share";

export const dynamic = "force-dynamic";

function aisleKey(listing: { kind: string; aisle: string | null }) {
  if (listing.kind === "bundle") return "bundles";
  return listing.aisle;
}

export async function generateMetadata({ params }: { params: Promise<{ productId: string }> }): Promise<Metadata> {
  const { productId } = await params;
  ensureStarterShelf();
  const listing = getListing(productId);
  if (
    !listing ||
    !visibleOnShop(listing) ||
    listingLoss(listing) ||
    !hasRealProductPhoto(listing.image) ||
    shopperListingOmitted(listing)
  ) {
    return { title: "Shop · XV-AIsle" };
  }
  const shown = publicListing(listing, isSampleListing(listing));
  const origin = publicSiteUrl();
  const canonical = `${origin}${shopCanonicalPath(
    listing.productId,
    andersonBySku(listing.productId) ? andersonProductPath(listing.productId) : null,
  )}`;
  const pricesOn = shopperMaySeePrice(listing.productId);
  const description = `${pricesOn ? `${money(listing.priceCents / 100)}. ` : ""}${shown.description}`.slice(0, 200);
  const image = productOgImage(origin, listing.image, shown.title);
  return {
    title: `${shown.title} · XV-AIsle`,
    description,
    alternates: { canonical },
    openGraph: { title: shown.title, description, url: canonical, images: [image] },
    twitter: {
      card: "summary_large_image",
      site: "@xvaisle",
      title: shown.title,
      description,
      images: [image.url],
    },
    robots: andersonShopRobots(listing.productId),
  };
}

export default async function ProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ productId: string }>;
  searchParams?: Promise<{ canceled?: string | string[] }>;
}) {
  const { productId } = await params;
  const query = searchParams ? await searchParams : {};
  const canceled = Array.isArray(query.canceled) ? query.canceled[0] : query.canceled;
  if (canceled) releaseHeldStock(canceled, productId);
  ensureStarterShelf();
  const listing = getListing(productId);
  if (
    !listing ||
    !visibleOnShop(listing) ||
    listingLoss(listing) ||
    !hasRealProductPhoto(listing.image) ||
    shopperListingOmitted(listing)
  ) {
    notFound();
  }
  const aisle = aisleKey(listing);
  const pricesOn = shopperMaySeePrice(listing.productId);
  const flagOn = showShopPrices();
  const picks: AislePick[] = aisle
    ? listPublished({ aisle })
        .filter(
          (item) =>
            item.productId !== listing.productId &&
            listedOnGrid(item) &&
            hasRealProductPhoto(item.image) &&
            !shopperListingOmitted(item),
        )
        .slice(0, 4)
        .map((item) =>
          withShopperPrice({
            productId: item.productId,
            title: publicListing(item, isSampleListing(item)).title,
            priceCents: item.priceCents,
            image: item.image,
            aisle: item.aisle,
            kind: item.kind === "bundle" ? ("bundle" as const) : undefined,
          }),
        )
    : [];
  const stock = readShopStock(listing.productId);
  const pickStock = soldOutByProduct(picks.map((pick) => pick.productId));
  const picksWithStock = picks.map((pick) => ({ ...pick, ...(pickStock.get(pick.productId) ? { soldOut: true } : {}) }));
  const origin = publicSiteUrl();
  const productUrl = `${origin}/shop/${listing.productId}`;
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const account = accountFromToken(token);
  const shareHref =
    account?.role === "reseller"
      ? resellerShareHref({ title: listing.title, productUrl, accountId: account.id })
      : buyerShareHref({ title: listing.title, productUrl });
  const operator = isOperatorAccount(account);
  const held = isHeldSample(listing);
  const pricedOwnStore = pricedOwnStoreCents(listing.productId) != null;
  const checkoutClosed = pricedOwnStore
    ? shopperSkuCheckoutRefused({ productId: listing.productId })
    : checkoutGate.refused();
  const teakSku = andersonBySku(listing.productId);
  const dogSku = americanDogBySku(listing.productId);
  const elaverixSku = elaverixBySku(listing.productId);
  const alpcourSku = alpcourBySku(listing.productId);
  const buyable = pricesOn && !checkoutClosed && itemOrderable(listing.productId);
  if (teakSku) {
    return (
      <ShopFrame livingNight>
        <div className="teak-shop-product">
          <AndersonProduct sku={teakSku} origin={origin} showPrices={pricesOn} />
          <AislePicks aisle={aisle} picks={picksWithStock} showPrices={pricesOn} />
        </div>
      </ShopFrame>
    );
  }
  if (dogSku) {
    return (
      <ShopFrame livingNight>
        <div className="teak-shop-product">
          <AmericanDogProduct sku={dogSku} origin={origin} showPrices={pricesOn} />
          <AislePicks aisle={aisle} picks={picksWithStock} showPrices={pricesOn} />
        </div>
      </ShopFrame>
    );
  }
  if (elaverixSku) {
    return (
      <ShopFrame livingNight>
        <div className="teak-shop-product">
          <ElaverixProduct sku={elaverixSku} origin={origin} showPrices={pricesOn} />
          <AislePicks aisle={aisle} picks={picksWithStock} showPrices={pricesOn} />
        </div>
      </ShopFrame>
    );
  }
  if (alpcourSku) {
    return (
      <ShopFrame livingNight>
        <div className="teak-shop-product">
          <AlpcourProduct sku={alpcourSku} origin={origin} showPrices={pricesOn} />
          <AislePicks aisle={aisle} picks={picksWithStock} showPrices={pricesOn} />
        </div>
      </ShopFrame>
    );
  }
  const jsonLd = JSON.stringify(
    productShopperJsonLd(
      { name: listing.title, url: productUrl, priceCents: listing.priceCents },
      pricesOn,
      buyable,
    ),
  ).replace(/</g, "\\u003c");
  return (
    <ShopFrame>
      <div>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
        <ProductBuy
          showPrices={pricesOn}
          listing={withShopperPrice(publicListing(listing, isSampleListing(listing)), pricesOn)}
          locked={!shopperMaySeePrice(listing.productId, flagOn) && flagOn}
          returnNote={sampleProductReturnNote(listing, returnCopyForListing(listing))}
          shareHref={shareHref}
          held={held}
          unconfirmed={!held && comingSoonListing(listing)}
          showReturnAddress={operator}
          nameUsSupplier={usSupplierConfirmed(listing)}
          shipWindow={shopProductShipLine(listing)}
          stock={{ unitsLeft: stock.unitsLeft, variants: stock.variants }}
          woodWarning={showsTeakProp65(listing.productId)}
          checkoutRefused={checkoutClosed}
        />
        <AislePicks aisle={aisle} picks={picksWithStock} showPrices={pricesOn} />
      </div>
    </ShopFrame>
  );
}
