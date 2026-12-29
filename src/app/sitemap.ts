import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { isQaCheckoutListing } from "@/lib/qa-checkout";
import { visibleOnShop } from "@/lib/server/starter-shelf";
import { appOrigin } from "@/lib/server/stripe";
import { listPublished } from "@/lib/server/store";
import { liveAislePaths } from "@/lib/amazon-aisles";
import { americanDogSitemapPaths } from "@/lib/american-dog";
import { elaverixSitemapPaths, isElaverixSku } from "@/lib/elaverix";
import { alpcourSitemapPaths, isAlpcourSku } from "@/lib/alpcour";
import { andersonSitemapPaths } from "@/lib/anderson-teak";
import { HOW_WE_JUDGE_PATH } from "@/lib/aisle-pages";
import { publicGridListings } from "@/lib/server/shop-catalog";
import { hasRealProductPhoto } from "@/lib/shop-photo";
import { comingSoonListing } from "@/lib/supplier-confirm";
import { sitemapEntry, sitemapPagePaths } from "@/lib/sitemap-paths";
import { isTestSkuId } from "@/lib/test-sku";
import { isAmericanDogSku } from "@/lib/american-dog";
import { isAndersonTeakSku } from "@/lib/teak-shopper-lines";
import { directBrandSitemapPaths, isDirectBrandSku } from "@/lib/direct-brands";

export const dynamic = "force-dynamic";

export { SITEMAP_EXCLUDED, SITEMAP_LASTMOD, SITEMAP_PATHS, sitemapEntry, sitemapIncludesShop, sitemapPagePaths } from "@/lib/sitemap-paths";

/** Public product URLs. Token pages, the QA fixture, and Coming soon rows stay out. */
export function sitemapListsProduct(listing: {
  productId: string;
  supplierName: string;
  published: boolean;
  hiddenFromShop?: boolean;
  title?: string | null;
  shipsFrom?: string | null;
  supplierUsConfirmed?: boolean | null;
  image?: string | null;
  kind?: string | null;
}) {
  if (isTestSkuId(listing.productId)) return false;
  // Anderson Teak and published direct-brand SKUs keep one canonical aisle URL.
  if (isAndersonTeakSku(listing.productId)) return false;
  if (isDirectBrandSku(listing.productId)) return false;
  if (isAmericanDogSku(listing.productId)) return false;
  if (isElaverixSku(listing.productId)) return false;
  if (isAlpcourSku(listing.productId)) return false;
  if (isQaCheckoutListing(listing)) return false;
  if (!visibleOnShop(listing)) return false;
  if (listing.kind === "bundle") return false;
  if (comingSoonListing(listing)) return false;
  if (!hasRealProductPhoto(listing.image)) return false;
  return true;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const origin = appOrigin();
  const listings = publicGridListings();
  const pages = [
    ...sitemapPagePaths(listings).map((path) => `${origin}${path}`),
    ...liveAislePaths().map((path) => `${origin}${path}`),
    `${origin}${HOW_WE_JUDGE_PATH}`,
    ...andersonSitemapPaths().map((path) => `${origin}${path}`),
    ...directBrandSitemapPaths().map((path) => `${origin}${path}`),
    ...americanDogSitemapPaths().map((path) => `${origin}${path}`),
    ...elaverixSitemapPaths().map((path) => `${origin}${path}`),
    ...alpcourSitemapPaths().map((path) => `${origin}${path}`),
  ];
  const products = listPublished()
    .filter(sitemapListsProduct)
    .map((listing) => `${origin}/shop/${listing.productId}`);
  return [...new Set([...pages, ...products])].map((url) => sitemapEntry(url));
}
