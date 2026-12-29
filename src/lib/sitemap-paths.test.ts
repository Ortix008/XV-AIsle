import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { SITEMAP_EXCLUDED, SITEMAP_PATHS, sitemapIncludesShop, sitemapPagePaths } from "./sitemap-paths";

describe("sitemap /shop inclusion", () => {
  it("omits /shop when the public catalog is empty", () => {
    assert.equal(sitemapIncludesShop([]), false);
    const paths = sitemapPagePaths([]);
    assert.equal(paths.includes("/shop"), false);
    assert.deepEqual(paths, SITEMAP_PATHS);
    assert.equal(paths.includes("/accessibility"), true);
    assert.equal(paths.includes("/about"), true);
    assert.equal(paths.includes("/sellers"), true);
    assert.equal(paths.includes("/assay"), true);
    for (const excluded of SITEMAP_EXCLUDED) assert.equal(paths.includes(excluded), false);
  });

  it("includes /shop when the public catalog has at least one listing", () => {
    const listings = [{ productId: "pan" }];
    assert.equal(sitemapIncludesShop(listings), true);
    const paths = sitemapPagePaths(listings);
    assert.equal(paths.includes("/shop"), true);
    assert.deepEqual(paths, ["/", "/agents", "/shop", ...SITEMAP_PATHS.slice(2)]);
    assert.equal(paths.includes("/accessibility"), true);
    assert.equal(sitemapIncludesShop([{}, {}]), true);
  });
});
