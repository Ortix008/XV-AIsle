import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AffiliateSpot, HomeGiftSpots } from "@/components/affiliate-spot";
import { TeakBand } from "@/components/aisle-guide";
import { AisleDetail } from "@/components/amazon-aisles";
import { CjPartnerCard } from "@/components/cj-partner-card";
import { PartnerAside } from "@/components/partner-aside";
import { PrimeVideoCard } from "@/components/prime-video-card";
import { ShopFrame } from "@/components/shop-frame";
import { visibleAndersonSkus } from "@/lib/anderson-teak";
import { AmericanDogShelf } from "@/components/american-dog-shelf";
import { ElaverixShelf } from "@/components/elaverix-shelf";
import { AlpcourShelf } from "@/components/alpcour-shelf";
import { DirectBrandBand } from "@/components/direct-brand-band";
import { DirectBrandShelf } from "@/components/direct-brand-product";
import { directBrandBySlug, directBrandShelfPath, publishedDirectBrands } from "@/lib/direct-brands";
import { CJ_PARTNER_STRIP_NOTE } from "@/config/affiliates";
import { requestTraffic } from "@/lib/agent-request";
import { liveAisleBySlug, liveAisles } from "@/lib/amazon-aisles";
import { aisleSeo, canonicalUrl, describedMetadata } from "@/lib/page-seo";

export function generateStaticParams() {
  return [...liveAisles().map((aisle) => ({ slug: aisle.slug })), ...publishedDirectBrands().map((brand) => ({ slug: brand.slug }))];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const aisle = liveAisleBySlug(slug);
  if (!aisle) {
    const brand = directBrandBySlug(slug);
    if (!brand) return {};
    return describedMetadata(brand.sellerLine, `${brand.displayName} · XV-AIsle`, canonicalUrl(directBrandShelfPath(brand.slug)));
  }
  const seo = aisleSeo(aisle.slug);
  const description = seo?.description || aisle.intro || "";
  const title = seo?.title ?? `${aisle.name} · XV-AIsle`;
  const canonical = canonicalUrl(`/aisles/${aisle.slug}`);
  if (!description) return { title, alternates: { canonical } };
  return describedMetadata(description, title, canonical);
}

export default async function AislePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const traffic = await requestTraffic(`/aisles/${slug}`);
  const aisle = liveAisleBySlug(slug);
  if (!aisle) {
    const brand = directBrandBySlug(slug);
    if (!brand) notFound();
    return (
      <ShopFrame showStorePayLine={false} showBrandBlock={false}>
        <DirectBrandShelf brand={brand} />
      </ShopFrame>
    );
  }
  if (slug === "home-and-gifts") {
    return (
      <ShopFrame showStorePayLine={false} showBrandBlock={false} showAmazonDisclosure livingNight>
        <AisleDetail
          aisle={aisle}
          traffic={traffic}
          belowHero={
            <>
              <TeakBand skus={visibleAndersonSkus()} headingId="gifts-teak" />
              <DirectBrandBand aisle="home-and-gifts" />
            </>
          }
          afterListings={<HomeGiftSpots traffic={traffic} />}
        />
      </ShopFrame>
    );
  }
  if (slug === "events-party-crafts") {
    return (
      <ShopFrame showStorePayLine={false} showBrandBlock={false} showAmazonDisclosure={aisle.items.length > 0}>
        <AisleDetail
          aisle={aisle}
          traffic={traffic}
          belowHero={
            <>
              <ElaverixShelf />
              <DirectBrandBand aisle="events-party-crafts" />
            </>
          }
          afterListings={
            <>
              <AffiliateSpot spot="gifts" traffic={traffic} />
              <AffiliateSpot spot="experiences" traffic={traffic} />
              <PartnerAside>
                <PrimeVideoCard />
              </PartnerAside>
            </>
          }
        />
      </ShopFrame>
    );
  }
  if (slug === "pets") {
    return (
      <ShopFrame showStorePayLine={false} showBrandBlock={false} showAmazonDisclosure={aisle.items.length > 0} livingNight>
        <AisleDetail
          aisle={aisle}
          traffic={traffic}
          belowHero={
            <>
              <AmericanDogShelf />
              <DirectBrandBand aisle={slug} />
            </>
          }
          afterListings={
            <PartnerAside note={CJ_PARTNER_STRIP_NOTE}>
              <CjPartnerCard aisle="pets" />
            </PartnerAside>
          }
        />
      </ShopFrame>
    );
  }
  if (slug === "auto-tools-gear") {
    return (
      <ShopFrame showStorePayLine={false} showBrandBlock={false} showAmazonDisclosure={aisle.items.length > 0}>
        <AisleDetail
          aisle={aisle}
          traffic={traffic}
          belowHero={
            <>
              <AlpcourShelf />
              <DirectBrandBand aisle={slug} />
            </>
          }
          afterListings={
            <PartnerAside note={CJ_PARTNER_STRIP_NOTE}>
              <CjPartnerCard aisle="car" />
            </PartnerAside>
          }
        />
      </ShopFrame>
    );
  }
  return (
    <ShopFrame showStorePayLine={false} showBrandBlock={false} showAmazonDisclosure={aisle.items.length > 0}>
      <AisleDetail
        aisle={aisle}
        traffic={traffic}
        belowHero={<DirectBrandBand aisle={slug} />}
      />
    </ShopFrame>
  );
}
