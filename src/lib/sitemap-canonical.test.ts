import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { andersonProductPath, andersonSitemapPaths, shopListingCanonicalPath, visibleAndersonSkus } from "./anderson-teak";
import { shopCanonicalPath } from "./direct-brands";

process.env.DATABASE_PATH = join(mkdtempSync(join(tmpdir(), "xvaisle-sitemap-canonical-")), "store.sqlite");

function restore(name: string, previous: string | undefined) {
  if (previous === undefined) delete process.env[name];
  else process.env[name] = previous;
}

describe("Anderson sitemap and shop canonicals", () => {
  it("omits every Anderson shop URL even when checkout and live Stripe flags are on", async () => {
    const previousCheckout = process.env.CHECKOUT_OPEN;
    const previousLive = process.env.STRIPE_ALLOW_LIVE;
    process.env.CHECKOUT_OPEN = "1";
    process.env.STRIPE_ALLOW_LIVE = "1";
    try {
      const { sitemapListsProduct } = await import("../app/sitemap");
      const { listPublished } = await import("./server/store");
      const { ensureAndersonListings } = await import("./server/anderson-shelf");
      const { getDb } = await import("./server/db");
      ensureAndersonListings(getDb());
      const origin = "https://xvaisle.com";
      for (const sku of visibleAndersonSkus()) {
        assert.equal(
          sitemapListsProduct({
            productId: sku.sku,
            supplierName: "Anderson Teak",
            published: true,
            image: sku.image.src,
            shipsFrom: "United States",
            supplierUsConfirmed: true,
          }),
          false,
          sku.sku,
        );
        assert.equal(andersonSitemapPaths().includes(andersonProductPath(sku.sku)), true, sku.sku);
        assert.equal(shopListingCanonicalPath(sku.sku), andersonProductPath(sku.sku));
        assert.equal(shopCanonicalPath(sku.sku, andersonProductPath(sku.sku)), andersonProductPath(sku.sku));
      }
      const urls = [
        ...andersonSitemapPaths().map((path) => `${origin}${path}`),
        ...listPublished()
          .filter(sitemapListsProduct)
          .map((listing) => `${origin}/shop/${listing.productId}`),
      ];
      assert.equal(new Set(urls).size, urls.length);
      for (const sku of visibleAndersonSkus()) {
        const aisle = `${origin}${andersonProductPath(sku.sku)}`;
        const shop = `${origin}/shop/${sku.sku}`;
        assert.equal(urls.filter((url) => url === aisle).length, 1, aisle);
        assert.equal(urls.includes(shop), false, shop);
      }
      const skuHits = urls.flatMap((url) => visibleAndersonSkus().filter((sku) => url.endsWith(`/${sku.sku}`)).map((sku) => sku.sku));
      assert.equal(new Set(skuHits).size, skuHits.length);
      assert.equal(skuHits.length, visibleAndersonSkus().length);
    } finally {
      restore("CHECKOUT_OPEN", previousCheckout);
      restore("STRIPE_ALLOW_LIVE", previousLive);
    }
  });

  it("points /shop SKU canonicals at the Anderson aisle URL", async () => {
    const { generateMetadata } = await import("../app/shop/[productId]/page");
    const meta = await generateMetadata({ params: Promise.resolve({ productId: "KC-033" }) });
    assert.equal(meta.alternates && "canonical" in meta.alternates ? meta.alternates.canonical : "", "https://xvaisle.com/aisles/anderson-teak/KC-033");
    assert.equal(meta.openGraph && "url" in meta.openGraph ? meta.openGraph.url : "", "https://xvaisle.com/aisles/anderson-teak/KC-033");
  });
});
