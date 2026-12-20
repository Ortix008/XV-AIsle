import type { Metadata } from "next";
import { AisleIndex } from "@/components/amazon-aisles";
import { PreloadImage } from "@/components/preload-image";
import { ShopFrame } from "@/components/shop-frame";
import { AISLE_INDEX_COPY, AISLE_TILE_SIZES } from "@/lib/amazon-aisles";
import { canonicalUrl, describedMetadata } from "@/lib/page-seo";
import { shelfAisleCards } from "@/lib/shelf-aisles";

export const metadata: Metadata = describedMetadata(
  AISLE_INDEX_COPY.description,
  AISLE_INDEX_COPY.title,
  canonicalUrl("/aisles"),
);

export default function AislesPage() {
  const cards = shelfAisleCards();
  const firstArt = cards.find((card) => card.art)?.art;
  const preloadHref = firstArt?.avifSrcSet?.split(" ")[0];
  return (
    <ShopFrame showStorePayLine={false} showBrandBlock={false}>
      {firstArt?.avifSrcSet && preloadHref ? (
        <PreloadImage
          href={preloadHref}
          imageSrcSet={firstArt.avifSrcSet}
          imageSizes={AISLE_TILE_SIZES}
          type="image/avif"
        />
      ) : null}
      <AisleIndex cards={cards} />
    </ShopFrame>
  );
}
