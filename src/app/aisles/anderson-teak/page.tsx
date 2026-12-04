import type { Metadata } from "next";
import { AndersonShelf } from "@/components/aisle-guide";
import { ShopFrame } from "@/components/shop-frame";
import { ANDERSON_BAND_INTRO } from "@/lib/anderson-teak";

export const metadata: Metadata = {
  title: "Sold by XV-AIsle · XV-AIsle",
  description: ANDERSON_BAND_INTRO,
};

export default function AndersonTeakShelfPage() {
  return (
    <ShopFrame showStorePayLine={false} showBrandBlock={false}>
      <AndersonShelf />
    </ShopFrame>
  );
}
