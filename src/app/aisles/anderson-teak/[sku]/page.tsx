import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { AndersonProduct } from "@/components/anderson-product";
import { ShopFrame } from "@/components/shop-frame";
import { andersonBySku, andersonProductPath, visibleAndersonSkus } from "@/lib/anderson-teak";
import { appOrigin } from "@/lib/server/stripe";

export function generateStaticParams() {
  return visibleAndersonSkus().map((sku) => ({ sku: sku.sku }));
}

export async function generateMetadata({ params }: { params: Promise<{ sku: string }> }): Promise<Metadata> {
  const { sku } = await params;
  const item = andersonBySku(sku);
  if (!item) return {};
  return {
    title: `${item.name} · XV-AIsle`,
    description: item.hook,
    alternates: { canonical: andersonProductPath(item.sku) },
    openGraph: { description: item.hook },
    twitter: { description: item.hook },
  };
}

export default async function AndersonProductPage({ params }: { params: Promise<{ sku: string }> }) {
  await connection();
  const { sku } = await params;
  const item = andersonBySku(sku);
  if (!item) notFound();
  return (
    <ShopFrame showStorePayLine={false} showBrandBlock={false}>
      <AndersonProduct sku={item} origin={appOrigin()} />
    </ShopFrame>
  );
}
