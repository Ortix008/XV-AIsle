import { Suspense } from "react";
import { AisleHero } from "@/components/aisle-hero";
import { BuyerOrder } from "@/components/buyer-order";
import { ShopFrame } from "@/components/shop-frame";
import { supportAddress } from "@/lib/signup-copy";

export default function BuyerOrderPage() {
  return (
    <ShopFrame>
      <Suspense fallback={<AisleHero kicker="Order" title="Your delivery" lede="Opening the order…" />}>
        <BuyerOrder supportEmail={supportAddress()} />
      </Suspense>
    </ShopFrame>
  );
}
