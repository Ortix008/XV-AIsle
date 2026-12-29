/** Static public pages listed in the sitemap. Bare /shop is added only when the public catalog has listings. */
export const SITEMAP_PATHS = [
  "/",
  "/agents",
  "/shop/shipping",
  "/shop/returns",
  "/shop/contact",
  "/shop/privacy",
  "/shop/terms",
  "/accessibility",
  "/about",
  "/sellers",
  "/assay",
];

/** W3C date for every sitemap URL. One content date, not a per-request clock. */
export const SITEMAP_LASTMOD = "2026-12-20";

export const SITEMAP_EXCLUDED = ["/sign-in", "/sign-up", "/shop?aisle=home-and-gifts", "/vendor/order"] as const;

export function sitemapEntry(url: string) {
  return { url, lastModified: SITEMAP_LASTMOD };
}

/** Bare /shop is only a useful sitemap URL when the public catalog has at least one listing. */
export function sitemapIncludesShop(listings: { length: number }): boolean {
  return listings.length > 0;
}

/** Sitemap page paths, with /shop included in its previous position when the catalog is stocked. */
export function sitemapPagePaths(listings: { length: number }): string[] {
  if (!sitemapIncludesShop(listings)) return [...SITEMAP_PATHS];
  const paths = [...SITEMAP_PATHS];
  const agents = paths.indexOf("/agents");
  paths.splice(agents + 1, 0, "/shop");
  return paths;
}
