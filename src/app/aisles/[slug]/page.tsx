import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AffiliateSpot } from "@/components/affiliate-spot";
import { TeakBand } from "@/components/aisle-guide";
import { AisleDetail } from "@/components/amazon-aisles";
import { CjPartnerCard } from "@/components/cj-partner-card";
import { PartnerAside } from "@/components/partner-aside";
import { PrimeVideoCard } from "@/components/prime-video-card";
import { ShopFrame } from "@/components/shop-frame";
import { kitchenAndersonSkus } from "@/lib/anderson-teak";
import { AmericanDogShelf } from "@/components/american-dog-shelf";
import { DirectBrandBand } from "@/components/direct-brand-band";
import { DirectBrandShelf } from "@/components/direct-brand-product";
import { directBrandBySlug, directBrandShelfPath, publishedDirectBrands } from "@/lib/direct-brands";
import { CJ_PARTNER_STRIP_NOTE, ticketsAisleListed } from "@/config/affiliates";
import { requestTraffic } from "@/lib/agent-request";
import { AMAZON_AISLES, liveAisleBySlug, liveAisles } from "@/lib/amazon-aisles";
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
  const tickets = slug === "tickets-and-events" ? AMAZON_AISLES.find((row) => row.slug === slug) : undefined;
  const aisle = liveAisleBySlug(slug) ?? (tickets && ticketsAisleListed(tickets.items.length) ? tickets : undefined);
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
  if (slug === "tickets-and-events") {
    const aisle = AMAZON_AISLES.find((row) => row.slug === slug);
    if (!aisle || !ticketsAisleListed(aisle.items.length)) notFound();
    return (
      <ShopFrame showStorePayLine={false} showBrandBlock={false} showAmazonDisclosure={aisle.items.length > 0}>
        <AisleDetail
          aisle={{ ...aisle, art: undefined }}
          traffic={traffic}
          belowHero={<AffiliateSpot spot="experiences" traffic={traffic} />}
          afterListings={
            <PartnerAside>
              <PrimeVideoCard />
            </PartnerAside>
          }
        />
      </ShopFrame>
    );
  }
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
  if (slug === "kitchen") {
    return (
      <ShopFrame showStorePayLine={false} showBrandBlock={false} showAmazonDisclosure>
        <AisleDetail
          aisle={aisle}
          traffic={traffic}
          belowHero={
            <>
              <TeakBand skus={kitchenAndersonSkus()} headingId="kitchen-teak" />
              <DirectBrandBand aisle="kitchen" />
            </>
          }
        />
      </ShopFrame>
    );
  }
  if (slug === "holiday") {
    return (
      <ShopFrame showStorePayLine={false} showBrandBlock={false} showAmazonDisclosure>
        <AisleDetail
          aisle={aisle}
          traffic={traffic}
          belowHero={<DirectBrandBand aisle="holiday" />}
          afterListings={
            <>
              <AffiliateSpot spot="gifts" traffic={traffic} />
              <PartnerAside>
                <PrimeVideoCard />
              </PartnerAside>
            </>
          }
        />
      </ShopFrame>
    );
  }
  const cjAisle = slug === "car" || slug === "pets" ? slug : null;
  return (
    <ShopFrame showStorePayLine={false} showBrandBlock={false} showAmazonDisclosure={aisle.items.length > 0} livingNight={slug === "pets"}>
      <AisleDetail
        aisle={aisle}
        traffic={traffic}
        belowHero={
          <>
            {slug === "pets" ? <AmericanDogShelf /> : null}
            <DirectBrandBand aisle={slug} />
          </>
        }
        afterListings={
          cjAisle ? (
            <PartnerAside note={CJ_PARTNER_STRIP_NOTE}>
              <CjPartnerCard aisle={cjAisle} />
            </PartnerAside>
          ) : null
        }
      />
    </ShopFrame>
  );
}
