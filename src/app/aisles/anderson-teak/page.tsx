import type { Metadata } from "next";
import { AndersonShelf } from "@/components/aisle-guide";
import { ShopFrame } from "@/components/shop-frame";
import { aisleSeo, canonicalUrl, describedMetadata } from "@/lib/page-seo";

const teak = aisleSeo("anderson-teak");

export const metadata: Metadata = describedMetadata(
  teak?.description ?? "",
  teak?.title,
  canonicalUrl("/aisles/anderson-teak"),
);

export default function AndersonTeakShelfPage() {
  return (
    <ShopFrame showStorePayLine={false} showBrandBlock={false} livingNight>
      <AndersonShelf />
    </ShopFrame>
  );
}
