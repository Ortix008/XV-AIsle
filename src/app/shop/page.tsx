import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { HomeGiftSpots } from "@/components/affiliate-spot";
import { TeakBand } from "@/components/aisle-guide";
import { AisleCardGrid, AmazonPickGrid } from "@/components/amazon-aisles";
import { ShopBandPreload } from "@/components/shop-band-art";
import { ShopFrame } from "@/components/shop-frame";
import { ShopGrid, type ShopCard } from "@/components/shop-grid";
import { aisleBySlug } from "@/lib/aisles";
import { HOME_AND_GIFTS_AMAZON_PICKS, liveAisleBySlug, type AmazonPick } from "@/lib/amazon-aisles";
import { canonicalStallSlug, LEGACY_RIG_SLUG, nightWorldBySlug } from "@/lib/night-worlds";
import { showShopPrices } from "@/lib/shop-prices";
import { shopCardsWithPhotos } from "@/lib/shop-photo";
import { homeGiftsListed, shopStallTabs } from "@/lib/home-aisles";
import { shelfAisleCards } from "@/lib/shelf-aisles";
import { giftsAndersonSkus } from "@/lib/anderson-teak";
import { AMERICAN_DOG_AISLE, isAmericanDogSku } from "@/lib/american-dog";
import { ELAVERIX_AISLE, isElaverixSku } from "@/lib/elaverix";
import { ALPCOUR_AISLE, isAlpcourSku } from "@/lib/alpcour";
import { AmericanDogShelf } from "@/components/american-dog-shelf";
import { ElaverixShelf } from "@/components/elaverix-shelf";
import { AlpcourShelf } from "@/components/alpcour-shelf";
import { FlagshipShelf } from "@/components/flagship-shelf";
import { listingInStall } from "@/lib/shop-stalls";
import { requestTraffic } from "@/lib/agent-request";
import type { Traffic } from "@/lib/agent-traffic";
import { canonicalUrl, describedMetadata } from "@/lib/page-seo";
import { publicGridListings } from "@/lib/server/shop-catalog";

export const dynamic = "force-dynamic";

const SHOP_LEDE =
  "Handpicked home pieces and everyday goods. Shipping is included in the price.";

export const metadata: Metadata = {
  ...describedMetadata(SHOP_LEDE, undefined, canonicalUrl("/shop")),
  title: { absolute: "Shop | XV-AIsle" },
};

function firstParam(value: string | string[] | undefined) {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
}

export function ShopScreen({
  slug,
  listings,
  showPrices = false,
  giftOffers,
  amazonPicks = HOME_AND_GIFTS_AMAZON_PICKS,
  traffic = null,
}: {
  slug: string;
  listings: ShopCard[];
  showPrices?: boolean;
  giftOffers?: Parameters<typeof HomeGiftSpots>[0]["offers"];
  amazonPicks?: readonly AmazonPick[];
  traffic?: Traffic | null;
}) {
  const canonical = canonicalStallSlug(slug);
  const aisle = canonical ? aisleBySlug(canonical) : null;
  const world = canonical ? nightWorldBySlug(canonical) : null;
  const pets = canonical === AMERICAN_DOG_AISLE ? liveAisleBySlug(AMERICAN_DOG_AISLE) : null;
  const events = canonical === ELAVERIX_AISLE ? liveAisleBySlug(ELAVERIX_AISLE) : null;
  const auto = canonical === ALPCOUR_AISLE ? liveAisleBySlug(ALPCOUR_AISLE) : null;
  const photos = shopCardsWithPhotos(listings);
  const stalls = shopStallTabs(photos, giftOffers);
  const giftsTeak = new Set(giftsAndersonSkus().map((sku) => sku.sku));
  const shown = pets
    ? photos.filter((item) => isAmericanDogSku(item.productId) || listingInStall(item, AMERICAN_DOG_AISLE))
      : events
      ? photos.filter((item) => isElaverixSku(item.productId) || listingInStall(item, ELAVERIX_AISLE))
      : auto
        ? photos.filter((item) => isAlpcourSku(item.productId) || listingInStall(item, ALPCOUR_AISLE))
      : world
        ? photos.filter((item) => listingInStall(item, world.slug))
        : photos;
  const gridListings =
    canonical === "home-and-gifts"
      ? shown.filter(
          (item) =>
            !giftsTeak.has(item.productId) &&
            !isAmericanDogSku(item.productId) &&
            !isElaverixSku(item.productId) &&
            !isAlpcourSku(item.productId),
        )
      : pets
        ? shown.filter((item) => !isAmericanDogSku(item.productId) && !isElaverixSku(item.productId) && !isAlpcourSku(item.productId))
        : events
          ? shown.filter((item) => !isElaverixSku(item.productId) && !isAlpcourSku(item.productId))
          : auto
            ? shown.filter((item) => !isAlpcourSku(item.productId))
          : shown.filter(
              (item) => !isAmericanDogSku(item.productId) && !isElaverixSku(item.productId) && !isAlpcourSku(item.productId),
            );
  const showAmazonPicks = canonical === "home-and-gifts";
  const shopIndex = !canonical;
  return (
    <ShopFrame
      showAmazonDisclosure={showAmazonPicks && amazonPicks.length > 0}
      livingNight={shopIndex || canonical === "home-and-gifts" || Boolean(pets)}
    >
      <ShopBandPreload />
      <ShopGrid
        kicker={world || aisle || pets || events || auto ? "Aisle" : "Store"}
        title={
          pets
            ? pets.name
            : events
              ? events.name
              : auto
                ? auto.name
                : world
                  ? world.title
                  : aisle
                    ? aisle.title
                    : "What's on the shelves"
        }
        lede={pets ? pets.intro : events ? events.intro : auto ? auto.intro : world ? world.story : SHOP_LEDE}
        query={
          pets || events || auto || world
            ? `?aisle=${encodeURIComponent(pets ? AMERICAN_DOG_AISLE : events ? ELAVERIX_AISLE : auto ? ALPCOUR_AISLE : world?.slug ?? "")}`
            : ""
        }
        empty={
          world || aisle || pets || events || auto
            ? "This aisle is quiet for now. Every piece is reviewed before it's listed, and new ones will show up here."
            : "Nothing's on the shelves yet. We're picking the first pieces now."
        }
        world={world}
        catalog
        stalls={stalls}
        shelves={shopIndex ? <AisleCardGrid cards={shelfAisleCards()} /> : null}
        browseHref={shopIndex ? "/aisles" : undefined}
        showPrices={showPrices}
        initialListings={shopIndex ? [] : gridListings}
        hideProductCards={shopIndex || Boolean(pets) || Boolean(events) || Boolean(auto)}
        afterHero={
          shopIndex ? (
            <>
              <FlagshipShelf />
              <AmericanDogShelf />
              <ElaverixShelf />
              <AlpcourShelf />
            </>
          ) : showAmazonPicks ? (
            <>
              <TeakBand skus={giftsAndersonSkus()} headingId="gifts-teak" />
              <AmazonPickGrid items={amazonPicks} />
              <HomeGiftSpots offers={giftOffers} traffic={traffic} />
            </>
          ) : pets ? (
            <AmericanDogShelf />
          ) : events ? (
            <ElaverixShelf />
          ) : auto ? (
            <AlpcourShelf />
          ) : null
        }
      />
    </ShopFrame>
  );
}

export default async function ShopPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
} = {}) {
  const params = searchParams ? await searchParams : {};
  const slug = firstParam(params.aisle);
  if (slug === LEGACY_RIG_SLUG) redirect("/shop?aisle=everyday-finds");
  if (slug === "bundles") redirect("/shop");
  const listings = publicGridListings() as ShopCard[];
  if (slug === "home-and-gifts" && !homeGiftsListed(listings)) redirect("/shop");
  if (!slug && listings.length === 0) redirect("/aisles");
  const traffic = await requestTraffic("/shop");
  return <ShopScreen slug={slug} listings={listings} showPrices={showShopPrices()} traffic={traffic} />;
}
