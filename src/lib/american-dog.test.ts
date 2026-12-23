import assert from "node:assert/strict";
import { existsSync, statSync } from "node:fs";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ShopScreen } from "../app/shop/page";
import AislePage from "../app/aisles/[slug]/page";
import { AmericanDogProduct } from "../components/american-dog-product";
import {
  AMERICAN_DOG_DELIVERY_ESTIMATE,
  AMERICAN_DOG_FULFILLED_NOTE,
  AMERICAN_DOG_RETURNS_FACT,
  AMERICAN_DOG_RETURNS_LINE,
  AMERICAN_DOG_SHIPPING_LINE,
  AMERICAN_DOG_SHIPS_FROM,
  AMERICAN_DOG_SHIPS_TO,
  AMERICAN_DOG_SKUS,
  americanDogBySku,
  americanDogCents,
  americanDogProductPath,
  americanDogPublicBlob,
  visibleAmericanDogSkus,
} from "./american-dog";
import { agentCatalogDocument, agentCatalogItems, catalogItemBySku, catalogProductJsonLd } from "./agent-catalog";
import { pricedOwnStoreCents } from "./priced-own-store";
import { showsTeakProp65 } from "./prop65-skus";
import { visibleAndersonSkus } from "./anderson-teak";
import { TEAK_SECURE_CHECKOUT_LINE } from "./teak-shopper-lines";

process.env.DATABASE_PATH = join(mkdtempSync(join(tmpdir(), "xvaisle-american-dog-")), "store.sqlite");

const BANNED = ["fr", "ee"].join("");
const EM_DASH = "\u2014";
const EN_DASH = "\u2013";

const EXPECTED = [
  ["AD-CP36", 9500, 'American Dog Armor 36" Crate Pad, Black', 'Armor 36" Crate Pad, Black'],
  ["AD-CP42", 11500, 'American Dog Armor 42" Crate Pad, Camel', 'Armor 42" Crate Pad, Camel'],
  ["AD-FCXL", 13900, "American Dog Furvana Cloud Bolstered Dog Bed, XL Black", "Furvana Cloud Bed, XL Black"],
  ["AD-RALG", 16500, "American Dog Armor Round Dog Bed, Large Black", "Armor Round Bed, Large Black"],
  ["AD-RE42", 19000, 'American Dog Armor Rectangle Dog Bed, Large 42" Black', 'Armor 42" Bed, Large Black'],
  ["AD-RBLG", 22500, "American Dog Armor Round Bolstered Dog Bed, Large Charcoal", "Armor Bolster Bed, Lg Charcoal"],
] as const;

function wholeWord(text: string, word: string) {
  return new RegExp(`(?:^|[^A-Za-z0-9])${word}(?:$|[^A-Za-z0-9])`, "i").test(text);
}

function restore(name: string, previous: string | undefined) {
  if (previous === undefined) delete process.env[name];
  else process.env[name] = previous;
}

function htmlHas(html: string, text: string) {
  return html.includes(text) || html.includes(text.replaceAll('"', "&quot;"));
}

describe("American Dog catalog", () => {
  it("keeps the six approved SKUs, prices, and copy guardrails", () => {
    assert.equal(visibleAmericanDogSkus().length, 6);
    assert.equal(AMERICAN_DOG_SKUS.length, 6);
    for (const [sku, cents, name, shortTitle] of EXPECTED) {
      const row = americanDogBySku(sku);
      assert.ok(row, sku);
      assert.equal(row.priceCents, cents);
      assert.equal(americanDogCents(sku), cents);
      assert.equal(pricedOwnStoreCents(sku), cents);
      assert.equal(row.name, name);
      assert.equal(row.shortTitle, shortTitle);
      assert.equal(row.shippingCents, 0);
      assert.equal(americanDogProductPath(sku), `/shop/${sku}`);
      const blob = [
        americanDogPublicBlob(row),
        AMERICAN_DOG_SHIPPING_LINE,
        AMERICAN_DOG_DELIVERY_ESTIMATE,
        AMERICAN_DOG_FULFILLED_NOTE,
        AMERICAN_DOG_RETURNS_LINE,
        AMERICAN_DOG_SHIPS_FROM,
        AMERICAN_DOG_SHIPS_TO,
        AMERICAN_DOG_RETURNS_FACT,
      ].join("\n");
      assert.equal(wholeWord(blob, BANNED), false, sku);
      assert.equal(blob.includes(EM_DASH), false, sku);
      assert.equal(blob.includes(EN_DASH), false, sku);
      assert.equal(/\bbanquet\b/i.test(blob), false, sku);
      assert.equal(/\bindestructible\b/i.test(blob), false, sku);
      assert.equal(/\b30-day\b/i.test(blob), false, sku);
      assert.equal(/\b30 days\b/i.test(blob), false, sku);
      assert.equal(blob.includes("Shipping is included in the price."), true, sku);
      assert.equal(row.description.includes("Shipping is included in the price."), true, sku);
      assert.equal(showsTeakProp65(sku), false, sku);
    }
    assert.equal(AMERICAN_DOG_RETURNS_LINE.includes("14-day return window"), true);
    assert.equal(visibleAndersonSkus().length, 8);
    assert.equal(pricedOwnStoreCents("KC-033"), 35400);
  });

  it("ships six 1000x1000 webp files under 80 KB", () => {
    for (const sku of visibleAmericanDogSkus()) {
      const path = join(process.cwd(), "public", sku.image.src.slice(1));
      assert.equal(existsSync(path), true, path);
      const size = statSync(path).size;
      assert.equal(size > 20 * 1024 && size <= 80 * 1024, true, `${path} ${size}`);
      assert.equal(sku.image.width, 1000);
      assert.equal(sku.image.height, 1000);
    }
  });
});

describe("American Dog shop surfaces", () => {
  it("lists all six SKUs on the shop index and Pets aisle", () => {
    const previous = process.env.SHOW_PRICES;
    delete process.env.SHOW_PRICES;
    try {
      const shop = renderToStaticMarkup(createElement(ShopScreen, { slug: "", listings: [] }));
      const pets = renderToStaticMarkup(createElement(ShopScreen, { slug: "pets", listings: [] }));
      const gifts = renderToStaticMarkup(createElement(ShopScreen, { slug: "home-and-gifts", listings: [] }));
      for (const sku of visibleAmericanDogSkus()) {
        assert.equal(shop.includes(`/shop/${sku.sku}`), true, sku.sku);
        assert.equal(pets.includes(`/shop/${sku.sku}`), true, sku.sku);
        assert.equal(gifts.includes(`/shop/${sku.sku}`), false, sku.sku);
        assert.equal(htmlHas(shop, sku.shortTitle), true, sku.sku);
        assert.equal(shop.includes(sku.image.src), true, sku.sku);
        assert.equal(shop.includes('width="1000"'), true);
        assert.equal(shop.includes("Shipping included"), true);
      }
      for (const sku of visibleAndersonSkus()) {
        assert.equal(shop.includes(`/aisles/anderson-teak/${sku.sku}`), true, sku.sku);
      }
      assert.equal(shop.includes("Direct US Furniture Collection"), true);
    } finally {
      restore("SHOW_PRICES", previous);
    }
  });

  it("puts the Pets hero first, then all six American Dog cards, then affiliate picks", async () => {
    const previous = process.env.SHOW_PRICES;
    delete process.env.SHOW_PRICES;
    try {
      const html = renderToStaticMarkup(await AislePage({ params: Promise.resolve({ slug: "pets" }) }));
      const headingAt = html.indexOf("For the pets in the family.");
      const heroAt = html.indexOf("affiliate-hero");
      const bannerAt = html.indexOf("/art/aisle-card-pets.webp");
      const ownAt = html.indexOf("american-dog-heading");
      const affiliateAt = html.indexOf("affiliate-grid");
      const partnerAt = html.indexOf("https://www.kqzyfj.com/click-101925111-15734938");
      assert.ok(headingAt >= 0);
      assert.ok(heroAt >= 0);
      assert.ok(bannerAt >= 0);
      assert.ok(ownAt >= 0);
      assert.ok(affiliateAt > 0);
      assert.ok(partnerAt > 0);
      assert.ok(heroAt < headingAt);
      assert.ok(headingAt < bannerAt);
      assert.ok(bannerAt < ownAt);
      assert.ok(ownAt < affiliateAt);
      assert.ok(affiliateAt < partnerAt);
      for (const sku of visibleAmericanDogSkus()) {
        const cardAt = html.indexOf(`/shop/${sku.sku}`);
        assert.ok(cardAt >= 0, sku.sku);
        assert.ok(ownAt < cardAt, sku.sku);
        assert.ok(cardAt < affiliateAt, sku.sku);
        assert.equal(html.includes(sku.image.src), true, sku.sku);
        assert.equal(html.includes("dark-well"), true, sku.sku);
      }
      assert.equal(html.includes("product-plate"), false);
      assert.equal(html.includes("product-frame"), false);
    } finally {
      restore("SHOW_PRICES", previous);
    }
  });

  it("renders the shared buy block without a Prop 65 warning", () => {
    const previousCheckout = process.env.CHECKOUT_OPEN;
    const previousPrices = process.env.SHOW_PRICES;
    const previousKey = process.env.STRIPE_SECRET_KEY;
    const previousSupport = process.env.SUPPORT_EMAIL;
    process.env.CHECKOUT_OPEN = "1";
    process.env.SHOW_PRICES = "1";
    process.env.STRIPE_SECRET_KEY = "sk_test_ready";
    process.env.SUPPORT_EMAIL = "support@example.test";
    try {
      const sku = americanDogBySku("AD-CP36");
      assert.ok(sku);
      const html = renderToStaticMarkup(createElement(AmericanDogProduct, { sku, origin: "http://127.0.0.1" }));
      assert.equal(htmlHas(html, sku.name), true);
      assert.equal(html.includes("$95.00"), true);
      assert.equal(html.includes("Shipping is included in the price."), true);
      assert.equal(html.includes(AMERICAN_DOG_DELIVERY_ESTIMATE), true);
      assert.equal(html.includes("Add to cart"), true);
      assert.equal(html.includes(TEAK_SECURE_CHECKOUT_LINE), true);
      assert.equal(html.includes("Verified Facts"), true);
      assert.equal(htmlHas(html, sku.description), true);
      assert.equal(html.includes(AMERICAN_DOG_FULFILLED_NOTE), true);
      assert.equal(
        html.includes(AMERICAN_DOG_RETURNS_LINE.replaceAll("{SUPPORT_EMAIL}", "support@example.test")),
        true,
      );
      assert.equal(html.includes("{SUPPORT_EMAIL}"), false);
      assert.equal(html.includes("<dialog"), true);
      assert.equal(html.includes('fetchPriority="high"') || html.includes('fetchpriority="high"'), true);
      assert.equal(html.includes('width="1000"'), true);
      assert.equal(html.includes('height="1000"'), true);
      assert.equal(html.includes("prop65-warning"), false);
      assert.equal(html.includes("California"), false);
    } finally {
      restore("CHECKOUT_OPEN", previousCheckout);
      restore("SHOW_PRICES", previousPrices);
      restore("STRIPE_SECRET_KEY", previousKey);
      restore("SUPPORT_EMAIL", previousSupport);
    }
  });
});

describe("American Dog catalog.json and checkout", () => {
  it("publishes InStock American Dog rows when checkout is open", async () => {
    const previousCheckout = process.env.CHECKOUT_OPEN;
    const previousKey = process.env.STRIPE_SECRET_KEY;
    process.env.CHECKOUT_OPEN = "1";
    process.env.STRIPE_SECRET_KEY = "sk_test_american_dog";
    try {
      const { GET } = await import("../app/catalog.json/route");
      const doc = (await (await GET()).json()) as { items: { sku: string; availability: string; price: number; url: string }[] };
      assert.equal(doc.items.length, 21);
      for (const sku of visibleAmericanDogSkus()) {
        const item = catalogItemBySku(sku.sku);
        assert.ok(item, sku.sku);
        assert.equal(item.availability, "InStock");
        assert.equal(item.priceCents, sku.priceCents);
        assert.equal(item.url, `https://xvaisle.com/shop/${sku.sku}`);
        const row = doc.items.find((entry) => entry.sku === sku.sku);
        assert.equal(row?.availability, "InStock");
        assert.equal(row?.price, sku.priceCents / 100);
        const offers = catalogProductJsonLd(item, true).offers as { availability: string; price: string };
        assert.equal(offers.availability, "https://schema.org/InStock");
        assert.equal(offers.price, (sku.priceCents / 100).toFixed(2));
      }
      const catalog = agentCatalogDocument();
      assert.equal(catalog.items.filter((item) => item.sku.startsWith("AD-")).length, 6);
      assert.equal(agentCatalogItems().length, 21);
    } finally {
      restore("CHECKOUT_OPEN", previousCheckout);
      restore("STRIPE_SECRET_KEY", previousKey);
    }
  });

  it("seeds listings, accepts cart adds, and charges the catalog price", async () => {
    const previousCheckout = process.env.CHECKOUT_OPEN;
    const previousPrices = process.env.SHOW_PRICES;
    const previousStripe = process.env.STRIPE_SECRET_KEY;
    process.env.CHECKOUT_OPEN = "1";
    delete process.env.SHOW_PRICES;
    process.env.STRIPE_SECRET_KEY = "sk_test_american_dog_cart";
    try {
      const { getDb } = await import("./server/db");
      const { getListing, createPendingOrder } = await import("./server/store");
      getDb();
      const listing = getListing("AD-RE42");
      assert.ok(listing);
      assert.equal(listing.published, true);
      assert.equal(listing.priceCents, 19000);
      assert.equal(listing.aisle, "pets");
      const { POST } = await import("../app/api/store/cart/route");
      const cart = await POST(
        new Request("http://localhost/api/store/cart", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ productId: "AD-RE42", qty: 2 }),
        }),
      );
      assert.equal(cart.status, 200);
      getDb().prepare("UPDATE listings SET price_cents = 1 WHERE product_id = ?").run("AD-RE42");
      const created = createPendingOrder({
        productId: "AD-RE42",
        qty: 1,
        ship: {
          name: "Test Buyer",
          email: "buyer@example.com",
          line1: "100 Example Street",
          city: "Denver",
          region: "CO",
          postal: "80202",
          country: "US",
        },
      });
      assert.equal("error" in created, false);
      if (!("error" in created)) {
        assert.equal(created.listing.priceCents, 19000);
        assert.equal(created.order.amountCents, 19000);
      }
      const closed = await POST(
        new Request("http://localhost/api/store/cart", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ productId: "not-american-dog", qty: 1 }),
        }),
      );
      assert.equal(closed.status, 503);
    } finally {
      restore("CHECKOUT_OPEN", previousCheckout);
      restore("SHOW_PRICES", previousPrices);
      restore("STRIPE_SECRET_KEY", previousStripe);
    }
  });

  it("refuses American Dog checkout when CHECKOUT_OPEN is unset", async () => {
    const previousCheckout = process.env.CHECKOUT_OPEN;
    delete process.env.CHECKOUT_OPEN;
    try {
      const { POST } = await import("../app/api/store/checkout/route");
      const response = await POST(
        new Request("http://127.0.0.1/api/store/checkout", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            productId: "AD-CP36",
            qty: 1,
            name: "Test Buyer",
            email: "buyer@example.com",
            line1: "100 Example Street",
            city: "Denver",
            region: "CO",
            postal: "80202",
            country: "US",
          }),
        }),
      );
      assert.equal(response.status, 503);
    } finally {
      restore("CHECKOUT_OPEN", previousCheckout);
    }
  });
});
