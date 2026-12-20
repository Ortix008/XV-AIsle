import type { Metadata } from "next";
import { AndersonReturns } from "@/components/anderson-product";
import { ShopFrame } from "@/components/shop-frame";
import { ANDERSON_RETURNS_HEADING, ANDERSON_RETURNS_NOTE } from "@/lib/anderson-teak";
import { canonicalUrl, describedMetadata } from "@/lib/page-seo";

export const metadata: Metadata = describedMetadata(
  ANDERSON_RETURNS_NOTE,
  `${ANDERSON_RETURNS_HEADING} · XV-AIsle`,
  canonicalUrl("/aisles/anderson-teak/returns"),
);

export default function AndersonReturnsPage() {
  return (
    <ShopFrame showStorePayLine={false} showBrandBlock={false}>
      <AndersonReturns />
    </ShopFrame>
  );
}
