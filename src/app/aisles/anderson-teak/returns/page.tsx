import type { Metadata } from "next";
import { AndersonReturns } from "@/components/anderson-product";
import { ShopFrame } from "@/components/shop-frame";
import { ANDERSON_RETURNS_HEADING } from "@/lib/anderson-teak";

export const metadata: Metadata = { title: `${ANDERSON_RETURNS_HEADING} · XV-AIsle` };

export default function AndersonReturnsPage() {
  return (
    <ShopFrame showStorePayLine={false} showBrandBlock={false}>
      <AndersonReturns />
    </ShopFrame>
  );
}
