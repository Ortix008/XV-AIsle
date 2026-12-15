import type { Metadata } from "next";
import { AndersonReturns } from "@/components/anderson-product";
import { ShopFrame } from "@/components/shop-frame";
import { ANDERSON_RETURNS_HEADING } from "@/lib/anderson-teak";
import { canonicalUrl } from "@/lib/page-seo";

export const metadata: Metadata = {
  title: `${ANDERSON_RETURNS_HEADING} · XV-AIsle`,
  alternates: { canonical: canonicalUrl("/aisles/anderson-teak/returns") },
};

export default function AndersonReturnsPage() {
  return (
    <ShopFrame showStorePayLine={false} showBrandBlock={false}>
      <AndersonReturns />
    </ShopFrame>
  );
}
