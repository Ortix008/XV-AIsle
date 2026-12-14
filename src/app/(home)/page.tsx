import { connection } from "next/server";
import { JoinScreen } from "@/components/home-screen";
import { MissionValues } from "@/components/mission-values";
import { PreloadImage } from "@/components/preload-image";
import type { ShopCard } from "@/components/shop-grid";
import { checkoutOpenLine } from "@/lib/checkout-open";
import { AccountProvider } from "@/lib/account-store";
import { showShopPrices } from "@/lib/shop-prices";
import { homepageNightSlugs, showHomeAisles, showHomeBuying } from "@/lib/home-aisles";
import { publicGridListings } from "@/lib/server/shop-catalog";
import { viewerIsOperator } from "@/lib/server/require-operator";
import { stripeTestMode } from "@/lib/server/stripe";

const HERO_POSTER = "/brand/hero-aisle-pedestals-1280.avif";
const HERO_DESK_AVIF =
  "/brand/hero-aisle-pedestals-800.avif 800w, /brand/hero-aisle-pedestals-1280.avif 1280w";
const HERO_BAND_AVIF = "/brand/hero-band-640.avif 640w, /brand/hero-band-780.avif 780w";
const HERO_BAND_SIZES = "125vw";

export default async function Page() {
  await connection();
  const buying = showHomeBuying();
  const checkoutLine = buying ? checkoutOpenLine(stripeTestMode()) : "";
  const operator = await viewerIsOperator();
  const listings = publicGridListings() as ShopCard[];
  const nightsOn = showHomeAisles();
  return (
    <>
      <PreloadImage
        href="/brand/hero-band-640.avif"
        imageSrcSet={HERO_BAND_AVIF}
        imageSizes={HERO_BAND_SIZES}
        type="image/avif"
        media="(max-width: 767px)"
      />
      <link
        rel="preload"
        as="image"
        href={HERO_POSTER}
        imageSrcSet={HERO_DESK_AVIF}
        imageSizes="100vw"
        type="image/avif"
        media="(min-width: 768px)"
        fetchPriority="high"
      />
      <AccountProvider>
        <JoinScreen
          checkoutLine={checkoutLine}
          showBuying={buying}
          operator={operator}
          showPrices={showShopPrices()}
          listings={listings}
          nightSlugs={nightsOn ? homepageNightSlugs(listings) : []}
        >
          <MissionValues />
        </JoinScreen>
      </AccountProvider>
    </>
  );
}
