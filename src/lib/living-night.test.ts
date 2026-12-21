import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ShopScreen } from "../app/shop/page";
import { AndersonProduct } from "../components/anderson-product";
import { andersonCutoutSrc } from "./anderson-cutout";
import { visibleAndersonSkus } from "./anderson-teak";
import { DAMAGE_PHOTO_LINE } from "./returns-policy";
import { TEAK_SECURE_CHECKOUT_LINE } from "./teak-shopper-lines";

const SKUS = ["CT-4320", "DS-3026", "KC-033", "LS-024", "PL-001", "TB-020MS", "TBF-5080R", "TVL-059"] as const;

describe("PR 76 cutouts and conversion", () => {
  it("ships 16 cutout files at the card and hero sizes", () => {
    for (const sku of SKUS) {
      for (const size of [600, 1000] as const) {
        const path = join(process.cwd(), "public", andersonCutoutSrc(sku, size).slice(1));
        assert.equal(existsSync(path), true, path);
        const limit = size === 600 ? 90 * 1024 : 220 * 1024;
        assert.equal(statSync(path).size <= limit, true, path);
      }
    }
  });

  it("puts the flagship shelf on the shop index with 600 cutouts", () => {
    const html = renderToStaticMarkup(createElement(ShopScreen, { slug: "", listings: [] }));
    assert.equal(html.includes("SOLD BY XV-AISLE"), true);
    assert.equal(html.includes("Direct US Furniture Collection"), true);
    assert.equal(html.includes("Shipping included in every price. Direct from a verified US warehouse."), true);
    for (const sku of visibleAndersonSkus()) {
      assert.equal(html.includes(andersonCutoutSrc(sku.sku, 600)), true, sku.sku);
      assert.equal(html.includes(`/aisles/anderson-teak/${sku.sku}`), true, sku.sku);
    }
    const shelf = html.indexOf("flagship-shelf");
    const aisle = html.indexOf("affiliate-index");
    assert.equal(shelf >= 0 && aisle > shelf, true);
  });

  it("renders the shared buy block with cutout hero, trust line, and verified facts", () => {
    const previousCheckout = process.env.CHECKOUT_OPEN;
    const previousPrices = process.env.SHOW_PRICES;
    const previousKey = process.env.STRIPE_SECRET_KEY;
    process.env.CHECKOUT_OPEN = "1";
    process.env.SHOW_PRICES = "1";
    process.env.STRIPE_SECRET_KEY = "sk_test_ready";
    try {
      const sku = visibleAndersonSkus().find((item) => item.sku === "KC-033");
      assert.ok(sku);
      const html = renderToStaticMarkup(createElement(AndersonProduct, { sku, origin: "http://127.0.0.1" }));
      assert.equal(html.includes(andersonCutoutSrc(sku.sku, 1000)), true);
      assert.equal(html.includes('width="1000"'), true);
      assert.equal(html.includes('height="1000"'), true);
      assert.equal(html.includes("fetchPriority=\"high\"") || html.includes("fetchpriority=\"high\""), true);
      assert.equal(html.includes(sku.image.alt), true);
      assert.equal(html.includes("Shipping is included in the price."), true);
      assert.equal(html.includes(TEAK_SECURE_CHECKOUT_LINE), true);
      assert.equal(html.includes("Verified Facts"), true);
      assert.equal(html.includes("Add to cart"), true);
      assert.equal(html.includes("<dialog"), true);
      assert.equal(html.includes("sku-snap"), true);
      assert.equal(html.includes("data-buy-cta"), true);
    } finally {
      if (previousCheckout === undefined) delete process.env.CHECKOUT_OPEN;
      else process.env.CHECKOUT_OPEN = previousCheckout;
      if (previousPrices === undefined) delete process.env.SHOW_PRICES;
      else process.env.SHOW_PRICES = previousPrices;
      if (previousKey === undefined) delete process.env.STRIPE_SECRET_KEY;
      else process.env.STRIPE_SECRET_KEY = previousKey;
    }
  });

  it("keeps the 7-day damage photo line as the shared returns and terms source", () => {
    assert.equal(DAMAGE_PHOTO_LINE, "For a damaged or defective item, email us a photo within 7 days of delivery.");
    const terms = readFileSync(new URL("../app/shop/terms/page.tsx", import.meta.url), "utf8");
    assert.equal(terms.includes("DAMAGE_PHOTO_LINE"), true);
    assert.equal(terms.includes("within 14 days of delivery"), true);
    assert.equal(terms.includes("30 days"), false);
  });
});
