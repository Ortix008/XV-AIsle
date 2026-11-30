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
  "/sign-in",
  "/sign-up",
];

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
