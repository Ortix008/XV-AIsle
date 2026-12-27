import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { AndersonProduct } from "@/components/anderson-product";
import { ShopFrame } from "@/components/shop-frame";
import { canonicalAisleSkuPath } from "@/lib/aisle-sku-route";
import { andersonBySku, andersonProductPath, visibleAndersonSkus } from "@/lib/anderson-teak";
import { canonicalUrl, describedMetadata } from "@/lib/page-seo";
import { appOrigin } from "@/lib/server/stripe";

export function generateStaticParams() {
  return visibleAndersonSkus().map((sku) => ({ sku: sku.sku }));
}

export async function generateMetadata({ params }: { params: Promise<{ sku: string }> }): Promise<Metadata> {
  const { sku } = await params;
  const item = andersonBySku(sku);
  if (!item) return {};
  return describedMetadata(item.hook, `${item.name} · XV-AIsle`, canonicalUrl(andersonProductPath(item.sku)));
}

export default async function AndersonProductPage({ params }: { params: Promise<{ sku: string }> }) {
  await connection();
  const { sku } = await params;
  const item = andersonBySku(sku);
  if (!item) {
    const canonical = canonicalAisleSkuPath("anderson-teak", sku);
    if (canonical) redirect(canonical);
    notFound();
  }
  return (
    <ShopFrame showStorePayLine={false} showBrandBlock={false} livingNight>
      <AndersonProduct sku={item} origin={appOrigin()} />
    </ShopFrame>
  );
}
