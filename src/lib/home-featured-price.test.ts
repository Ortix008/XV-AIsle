import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";

process.env.DATABASE_PATH = join(mkdtempSync(join(tmpdir(), "xvaisle-home-price-")), "store.sqlite");
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ShopGrid, type ShopCard } from "../components/shop-grid";
import { money } from "./money";
import { SHOP_CARD_STATUS, showShopPrices } from "./shop-prices";
import { pricedOwnStoreCents } from "./priced-own-store";
import { pricedTeakCents } from "./sku-price";
import { homeFeaturedListings } from "./home-featured";

function cardHtml(html: string, productId: string) {
  const href = `href="/shop/${productId}"`;
  const at = html.indexOf(href);
  assert.ok(at >= 0, productId);
  const start = html.lastIndexOf("<li", at);
  const end = html.indexOf("</li>", at);
  assert.ok(start >= 0 && end > start, productId);
  return html.slice(start, end);
}

describe("homepage featured prices", () => {
  it("shows a live teak price and keeps a price_live 0 card on Coming soon when SHOW_PRICES is unset", async () => {
    const previous = process.env.SHOW_PRICES;
    delete process.env.SHOW_PRICES;
    try {
      assert.equal(showShopPrices(), false);
      const { publicGridListings } = await import("./server/shop-catalog");
      const listings = publicGridListings() as ShopCard[];
      const live = listings.find((item) => pricedTeakCents(item.productId) != null);
      const held = listings.find((item) => item.productId === "SPA-3120");
      assert.ok(live, "a priced teak SKU is on the shop grid");
      assert.equal(held, undefined, "unpriced teak shower mats stay off the shop grid");
      assert.equal(live.priceCents, pricedTeakCents(live.productId));

      const html = renderToStaticMarkup(
        createElement(ShopGrid, {
          kicker: "Featured",
          title: "In the store",
          lede: "Sold by XV-AIsle. Shipping is included in the price.",
          query: "",
          empty: "Nothing's on the shelves yet. We're picking the first pieces now.",
          limit: 4,
          seeAllHref: "/shop",
          level: "section",
          hideWhenEmpty: true,
          band: true,
          photosOnly: true,
          homeFeatured: true,
          showPrices: showShopPrices(),
          initialListings: listings,
        }),
      );

      const featured = homeFeaturedListings(listings);
      assert.equal(featured.length, 4);
      for (const listing of featured) {
        const card = cardHtml(html, listing.productId);
        const cents = pricedOwnStoreCents(listing.productId);
        if (cents != null) {
          assert.equal(card.includes(money(cents / 100)), true, listing.productId);
          assert.equal(card.includes(SHOP_CARD_STATUS), false, listing.productId);
        } else {
          assert.equal(card.includes(SHOP_CARD_STATUS), true, listing.productId);
          assert.equal(/\$\d/.test(card), false, listing.productId);
        }
        assert.equal(card.includes("dark-well"), true, listing.productId);
        assert.equal(card.includes("product-plate"), false, listing.productId);
        assert.equal(card.includes("product-frame"), false, listing.productId);
        if (pricedTeakCents(listing.productId) != null) {
          assert.equal(card.includes(`/anderson/cutouts/${listing.productId}-cutout-600.webp`), true, listing.productId);
          assert.equal(card.includes(`/anderson/${listing.productId}-800.webp`), false, listing.productId);
        }
      }

      const heldCard = renderToStaticMarkup(
        createElement(ShopGrid, {
          kicker: "Featured",
          title: "In the store",
          lede: "Sold by XV-AIsle. Shipping is included in the price.",
          query: "",
          empty: "Nothing's on the shelves yet. We're picking the first pieces now.",
          limit: 4,
          showPrices: showShopPrices(),
          initialListings: [{ productId: "SPA-3120", title: "Rectangular Teak Shower Mat, Roll It and Go", image: "/anderson/SPA-3120-800.webp" }],
        }),
      );
      assert.equal(heldCard.includes(SHOP_CARD_STATUS), true);
      assert.equal(/\$\d/.test(heldCard), false);

      const liveCard = renderToStaticMarkup(
        createElement(ShopGrid, {
          kicker: "Featured",
          title: "In the store",
          lede: "Sold by XV-AIsle. Shipping is included in the price.",
          query: "",
          empty: "Nothing's on the shelves yet. We're picking the first pieces now.",
          limit: 4,
          showPrices: showShopPrices(),
          initialListings: [live],
        }),
      );
      assert.equal(liveCard.includes(money((live.priceCents ?? 0) / 100)), true);
      assert.equal(liveCard.includes(SHOP_CARD_STATUS), false);

      const css = readFileSync("src/app/globals.css", "utf8");
      assert.equal(css.includes("--shop-plate: transparent;"), true);
      assert.equal(/\.product-plate \{[\s\S]*?background: #ffffff;/.test(css), false);
      assert.equal(/\.product-plate \{[\s\S]*?background: transparent;/.test(css), true);
    } finally {
      if (previous === undefined) delete process.env.SHOW_PRICES;
      else process.env.SHOW_PRICES = previous;
    }
  });
});
