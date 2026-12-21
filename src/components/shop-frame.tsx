import type { ReactNode } from "react";
import { AisleLive } from "@/components/aisle-live";
import { LivingNightCanvas } from "@/components/living-night";
import { ShopFooter } from "@/components/shop-footer";
import { StoreHeader } from "@/components/store-header";
import { AccountProvider } from "@/lib/account-store";

export function ShopFrame({
  children,
  showStorePayLine = false,
  showBrandBlock = false,
  showAmazonDisclosure = false,
  livingNight = false,
}: {
  children: ReactNode;
  showStorePayLine?: boolean;
  showBrandBlock?: boolean;
  showAmazonDisclosure?: boolean;
  livingNight?: boolean;
}) {
  return (
    <AccountProvider>
    <div className={`flex min-h-dvh flex-col bg-background text-foreground${livingNight ? " living-night-page" : ""}`}>
      {livingNight ? <LivingNightCanvas /> : null}
      {livingNight ? <AisleLive /> : null}
      <a
        href="#store-main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:bg-background focus:px-3 focus:py-2"
      >
        Skip to content
      </a>
      <StoreHeader />
      <main id="store-main" className="flex-1">
        {children}
      </main>
      <ShopFooter
        showStorePayLine={showStorePayLine}
        showBrandBlock={showBrandBlock}
        showAmazonDisclosure={showAmazonDisclosure}
      />
    </div>
    </AccountProvider>
  );
}
