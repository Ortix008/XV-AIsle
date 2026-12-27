import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { DirectBrandProduct } from "@/components/direct-brand-product";
import { ShopFrame } from "@/components/shop-frame";
import { canonicalAisleSkuPath } from "@/lib/aisle-sku-route";
import { directBrandProductPath, directBrandSku, visibleDirectBrandSkus } from "@/lib/direct-brands";
import { canonicalUrl, describedMetadata } from "@/lib/page-seo";
import { appOrigin } from "@/lib/server/stripe";

export const dynamic = "force-dynamic";
export const dynamicParams = true;

export function generateStaticParams() {
  return visibleDirectBrandSkus().map(({ brand, sku }) => ({ slug: brand.slug, sku: sku.sku }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; sku: string }>;
}): Promise<Metadata> {
  const { slug, sku } = await params;
  const row = directBrandSku(slug, sku);
  if (!row) return {};
  return describedMetadata(row.sku.hook, `${row.sku.name} · XV-AIsle`, canonicalUrl(directBrandProductPath(slug, sku)));
}

export default async function DirectBrandProductPage({
  params,
}: {
  params: Promise<{ slug: string; sku: string }>;
}) {
  await connection();
  const { slug, sku } = await params;
  const canonical = canonicalAisleSkuPath(slug, sku);
  if (canonical) redirect(canonical);
  const row = directBrandSku(slug, sku);
  if (!row) notFound();
  return (
    <ShopFrame showStorePayLine={false} showBrandBlock={false}>
      <DirectBrandProduct brand={row.brand} sku={row.sku} origin={appOrigin()} />
    </ShopFrame>
  );
}
