import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";

process.env.DATABASE_PATH = join(mkdtempSync(join(tmpdir(), "xvaisle-locked-price-")), "store.sqlite");
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PRICE_NOT_AVAILABLE } from "./anderson-copy";
import { AndersonProduct } from "../components/anderson-product";
import { TeakCard } from "../components/aisle-guide";
import { AislePicks } from "../components/aisle-picks";
import { ProductBuy } from "../components/product-buy";
import { ShopCardCopy } from "../components/shop-grid";
import { visibleAndersonSkus } from "./anderson-teak";
import { checkoutGate } from "./checkout-gate";

const SKU = "KC-033";

describe("locked Anderson price", () => {
  it("shows no price and a disabled CTA on every shopper surface", async () => {
    const previous = process.env.SHOW_PRICES;
    const previousCheckout = process.env.CHECKOUT_OPEN;
    const refused = checkoutGate.refused;
    process.env.SHOW_PRICES = "1";
    process.env.CHECKOUT_OPEN = "1";
    checkoutGate.refused = () => false;
    let previousShipping: number | null = null;
    try {
      const { getDb } = await import("./server/db");
      getDb();
      const sku = visibleAndersonSkus().find((item) => item.sku === SKU);
      assert.ok(sku);
      const lockedSku = { ...sku, shippingCents: null };
      previousShipping = sku.shippingCents;
      sku.shippingCents = null;

      const aisle = renderToStaticMarkup(
        createElement(AndersonProduct, { sku: lockedSku, origin: "http://127.0.0.1", showPrices: true }),
      );
      assert.equal(aisle.includes(PRICE_NOT_AVAILABLE), true);
      assert.equal(/\$\d/.test(aisle), false);
      assert.equal(aisle.includes("Offer"), false);
      assert.equal(aisle.includes('disabled') && aisle.includes('aria-disabled="true"'), true);

      const kitchen = renderToStaticMarkup(createElement(TeakCard, { sku, showPrices: true }));
      assert.equal(kitchen.split(PRICE_NOT_AVAILABLE).length - 1, 1);
      assert.equal(kitchen.includes('aria-hidden="true"'), true);
      assert.equal(kitchen.includes("shop-card-price"), true);
      assert.equal(kitchen.includes('class="ap-price"'), false);
      assert.equal(/\$\d/.test(kitchen), false);
      assert.equal(kitchen.includes("/anderson/cutouts/KC-033-cutout-600.webp"), true);

      const { publicGridListings } = await import("./server/shop-catalog");
      const card = publicGridListings().find((item) => item.productId === SKU);
      assert.ok(card);
      assert.equal("priceCents" in card && card.priceCents != null, false);
      assert.equal(card.priceUnavailable, true);
      const shopCard = renderToStaticMarkup(createElement(ShopCardCopy, { listing: card, showPrices: true }));
      assert.equal(shopCard.includes(PRICE_NOT_AVAILABLE), true);
      assert.equal(/\$\d/.test(shopCard), false);

      const picks = renderToStaticMarkup(
        createElement(AislePicks, {
          aisle: "kitchen",
          showPrices: true,
          picks: [{ productId: SKU, title: sku.name, image: sku.image.src, priceUnavailable: true }],
        }),
      );
      assert.equal(picks.includes(PRICE_NOT_AVAILABLE), true);
      assert.equal(picks.includes('aria-disabled="true"'), true);
      assert.equal(/\$\d/.test(picks), false);

      const buy = renderToStaticMarkup(
        createElement(ProductBuy, {
          showPrices: false,
          locked: true,
          listing: {
            productId: SKU,
            sku: SKU,
            title: sku.name,
            description: sku.hook,
            image: sku.image.src,
            supplierName: "Anderson Teak",
          },
          returnNote: "Returns go back to Anderson Teak's US warehouse.",
          shareHref: "https://x.com/intent/post",
        }),
      );
      assert.equal(buy.includes("shop-card-price"), true);
      assert.equal(buy.includes('class="product-price"'), false);
      assert.equal(buy.includes(PRICE_NOT_AVAILABLE), true);
      assert.equal(buy.includes("Continue to checkout"), false);
      assert.equal(aisle.includes("shop-card-price"), true);
      assert.equal(aisle.includes('class="ap-price"'), false);
      assert.equal(kitchen.includes(PRICE_NOT_AVAILABLE), true);
      assert.equal(picks.includes("Continue to checkout"), false);
      assert.equal(buy.includes('aria-disabled="true"'), true);
      assert.equal(/\$\d/.test(buy), false);

      const { generateMetadata } = await import("../app/shop/[productId]/page");
      const meta = await generateMetadata({ params: Promise.resolve({ productId: SKU }) });
      const description = String(meta.description ?? "");
      assert.equal(description.includes("$"), false);
      assert.equal(description.includes(sku.hook.slice(0, 24)), true);

      const { GET } = await import("../app/api/store/catalog/route");
      const payload = (await GET().json()) as { products: { id: string; price?: string }[] };
      const row = payload.products.find((item) => item.id === SKU);
      assert.ok(row);
      assert.equal("price" in row, false);
      assert.equal(JSON.stringify(row).includes("Offer"), false);
      assert.equal(/\$\d/.test(JSON.stringify(row)), false);
    } finally {
      const sku = visibleAndersonSkus().find((item) => item.sku === SKU);
      if (sku) sku.shippingCents = previousShipping;
      checkoutGate.refused = refused;
      if (previous === undefined) delete process.env.SHOW_PRICES;
      else process.env.SHOW_PRICES = previous;
      if (previousCheckout === undefined) delete process.env.CHECKOUT_OPEN;
      else process.env.CHECKOUT_OPEN = previousCheckout;
    }
  });
});
