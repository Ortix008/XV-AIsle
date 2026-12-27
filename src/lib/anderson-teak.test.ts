import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { describe, it } from "node:test";
import { shelfLeadDays } from "./server/anderson-shelf";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  ANDERSON_BAND_INTRO,
  ANDERSON_CHECKOUT_CLOSED_LINE,
  ANDERSON_DELIVERY_REFUND,
  ANDERSON_FEE_GLANCE,
  ANDERSON_TAX_REFUND,
  ANDERSON_RETURNS_NOTE,
  ANDERSON_SELLER_LINE,
  ANDERSON_SHIPS_FROM,
  ANDERSON_SKUS,
  andersonPublicBlob,
  visibleAndersonSkus,
} from "./anderson-teak";
import { AndersonShelf } from "../components/aisle-guide";
import { AndersonProduct, AndersonReturns } from "../components/anderson-product";
import { TeakCard } from "../components/aisle-guide";
import { TeakCheckout } from "../components/teak-checkout";
import { PROP65_WARNING_TEXT } from "./prop65-warning";
import { HOLIDAY_GUIDE_PICKS, KITCHEN_GUIDE_PICKS } from "./aisle-pages";
import { QA_TEST_BANNER } from "./shelf-copy";

const BANNED = ["Prop 65", "California", "WARNING", "cancer", "reproductive"];

describe("Anderson SKU visibility", () => {
  it("hides KC-053 and BCA-055 and lists the 12 approved SKUs", () => {
    const visible = visibleAndersonSkus().map((sku) => sku.sku);
    assert.equal(visible.includes("KC-053"), false);
    assert.equal(visible.includes("BCA-055"), false);
    assert.equal(visible.includes("WDH-047"), false);
    assert.equal(visible.includes("SPA-5050"), false);
    assert.equal(visible.includes("SPA-6161"), false);
    assert.equal(visible.includes("SPA-3120"), false);
    assert.equal(visible.length, 8);
    assert.deepEqual(
      ANDERSON_SKUS.filter((sku) => !sku.visible).map((sku) => sku.sku),
      ["KC-053", "BCA-055", "SPA-5050", "SPA-6161", "SPA-3120", "WDH-047"],
    );
    assert.equal(ANDERSON_SKUS.some((sku) => sku.sku === "SPA-5050"), true);
  });
});

describe("Anderson public copy rules", () => {
  const visible = visibleAndersonSkus();
  const blob = [
    ANDERSON_SELLER_LINE,
    ANDERSON_SHIPS_FROM,
    ANDERSON_RETURNS_NOTE,
    ANDERSON_BAND_INTRO,
    ANDERSON_FEE_GLANCE,
    ANDERSON_DELIVERY_REFUND,
    ANDERSON_TAX_REFUND,
    ...visible.map(andersonPublicBlob),
  ].join("\n");

  it("uses the approved return lines and no fee fraction", () => {
    const mark = "%";
    assert.equal(
      ANDERSON_FEE_GLANCE,
      "Returns on this item must be unassembled and in the original box. You pay return shipping, and the original delivery cost comes out of your refund.",
    );
    assert.equal(
      ANDERSON_DELIVERY_REFUND,
      "You pay return shipping, and the original delivery cost comes out of your refund.",
    );
    assert.equal(ANDERSON_TAX_REFUND, "Tax is refunded in full.");
    assert.equal(blob.toLowerCase().includes("percent"), false);
    assert.equal(blob.includes(mark), false);
  });

  it("has no Prop 65 warning language outside the wood-dust warning, and no 206 lb figure", () => {
    const outside = blob.split(PROP65_WARNING_TEXT).join("");
    for (const word of BANNED) {
      assert.equal(outside.toLowerCase().includes(word.toLowerCase()), false, word);
    }
    assert.equal(blob.includes("206 lb"), false);
    assert.equal(blob.includes("Canoga"), false);
    assert.equal(blob.includes("Unit B"), false);
  });

  it("keeps a trailing period off every teak image alt", () => {
    for (const sku of ANDERSON_SKUS) {
      assert.equal(sku.image.alt.endsWith("."), false, sku.sku);
    }
    const shelf = renderToStaticMarkup(createElement(AndersonShelf));
    const first = visible[0];
    assert.ok(first);
    const card = renderToStaticMarkup(createElement(TeakCard, { sku: first }));
    for (const html of [shelf, card]) {
      const alts = [...html.matchAll(/\balt="([^"]*)"/g)].map((match) => match[1] ?? "");
      for (const alt of alts) {
        if (!alt) continue;
        assert.equal(alt.endsWith("."), false, alt);
      }
    }
    for (const sku of visible) {
      const product = renderToStaticMarkup(
        createElement(AndersonProduct, { sku, origin: "https://xvaisle.com" }),
      );
      assert.equal(product.includes(`alt="${sku.image.alt}"`), true, sku.sku);
      assert.equal(sku.image.alt.endsWith("."), false, sku.sku);
    }
  });

  it("keeps teak out of the four manufactured-wood writeups", () => {
    for (const sku of visible.filter((item) => item.manufacturedWood)) {
      assert.equal(/teak/i.test(andersonPublicBlob(sku)), false, sku.sku);
    }
  });

  it("does not use the retired seller line", () => {
    assert.equal(blob.includes("Sold and shipped by Anderson Teak"), false);
    assert.equal(ANDERSON_SELLER_LINE, "Sold by XV-AIsle · Ships from Anderson Teak");
  });
});

describe("delivery leads", () => {
  const leads: Record<string, number> = {
    "KC-033": 2,
    "CT-4320": 2,
    "TVL-059": 2,
    "WDH-047": 2,
    "SPA-5050": 3,
    "SPA-6161": 3,
    "LS-024": 5,
    "SPA-3120": 5,
    "TB-020MS": 5,
    "DS-3026": 5,
    "TBF-5080R": 5,
    "PL-001": 5,
  };

  it("matches the approved lead for every visible SKU", () => {
    const visible = visibleAndersonSkus();
    assert.equal(visible.length, 8);
    for (const sku of visible) {
      assert.equal(sku.leadBusinessDays, leads[sku.sku], sku.sku);
    }
  });

  it("hides the delivery block when the lead is missing", () => {
    const sku = visibleAndersonSkus().find((item) => item.sku === "TVL-059");
    assert.ok(sku);
    const html = renderToStaticMarkup(
      createElement(AndersonProduct, { sku: { ...sku, leadBusinessDays: null }, origin: "http://127.0.0.1" }),
    );
    assert.equal(html.includes("Delivery estimate"), false);
    assert.equal(html.includes("{LEAD}"), false);
    assert.equal(html.includes("to reach you"), false);
  });
});

describe("TVL-059 product page", () => {
  it("includes the 154 lb top and never 206", () => {
    const sku = visibleAndersonSkus().find((item) => item.sku === "TVL-059");
    assert.ok(sku);
    const html = renderToStaticMarkup(createElement(AndersonProduct, { sku, origin: "http://127.0.0.1" }))
      .replaceAll("&quot;", '"')
      .replaceAll("&#x27;", "'");
    assert.equal(html.includes("154 lb"), true);
    assert.equal(html.includes("Returns on this item must be unassembled and in the original box."), true);
    assert.equal(html.includes("For a damaged or defective item, email us a photo within 7 days of delivery."), true);
    assert.equal(html.includes("Return shipping is paid by the shopper."), false);
    const fee = "You pay return shipping, and the original delivery cost comes out of your refund.";
    assert.equal(html.includes(fee), false);
    assert.equal(
      html.split("Because shipping is included, your refund is the full item price, with nothing taken out for delivery.").length - 1,
      1,
    );
    const lines = [
      "Returns on this item must be unassembled and in the original box.",
      "Tax is refunded in full.",
      "For a damaged or defective item, email us a photo within 7 days of delivery.",
      "Once it's put together or glued, it can't come back.",
      "You have 14 days to start a return.",
      "Returns go back to Anderson Teak's US warehouse.",
    ];
    let cursor = html.indexOf(lines[0]) - 1;
    for (const line of lines) {
      const at = html.indexOf(line, cursor + 1);
      assert.equal(at > cursor, true, line);
      cursor = at;
    }
    assert.equal(html.includes("206"), false);
    const sizeLine = `${sku.dimensions} · ${sku.weightLb} lb`;
    assert.equal(html.split(sizeLine).length - 1, 1);
  });
});

describe("Anderson shelf cards", () => {
  it("uses dark-well cutouts on every shelf card and keeps returns copy on the product page", () => {
    const deducted = "the original delivery cost comes out of your refund";
    const included = "You pay return shipping. Because shipping is included, your refund is the full item price, with nothing taken out for delivery.";
    for (const sku of visibleAndersonSkus()) {
      const html = renderToStaticMarkup(createElement(TeakCard, { sku })).replaceAll("&#x27;", "'");
      assert.equal(html.includes(deducted), false, sku.sku);
      assert.equal(html.includes("dark-well"), true, sku.sku);
      assert.equal(html.includes(`/anderson/cutouts/${sku.sku}-cutout-600.webp`), true, sku.sku);
      assert.equal(html.includes(`/anderson/${sku.sku}-800.webp`), false, sku.sku);
      assert.equal(html.includes("product-plate"), false, sku.sku);
      const product = renderToStaticMarkup(
        createElement(AndersonProduct, { sku, origin: "https://xvaisle.com" }),
      ).replaceAll("&#x27;", "'");
      assert.equal(product.includes(included), true, sku.sku);
    }
  });
});

describe("Anderson returns page", () => {
  it("uses the product Returns box order and states the fee once", () => {
    const html = renderToStaticMarkup(createElement(AndersonReturns))
      .replaceAll("&quot;", '"')
      .replaceAll("&#x27;", "'");
    const fee = "You pay return shipping. Because shipping is included, your refund is the full item price, with nothing taken out for delivery.";
    const deducted = "the original delivery cost comes out of your refund";
    assert.equal(html.includes("<h1>"), true);
    assert.equal(html.includes(deducted), false);
    assert.equal(html.split(fee).length - 1, 1);
    const lines = [
      "Returns on this item must be unassembled and in the original box.",
      "Tax is refunded in full.",
      "For a damaged or defective item, email us a photo within 7 days of delivery.",
      "Once it's put together or glued, it can't come back.",
      "You have 14 days to start a return.",
      "Returns go back to Anderson Teak's US warehouse.",
    ];
    let cursor = -1;
    for (const line of lines) {
      const at = html.indexOf(line);
      assert.equal(at > cursor, true, line);
      cursor = at;
    }
  });
});

describe("locked Anderson item", () => {
  it("shows the lock line and no price when shipping is unset, even with prices on", () => {
    const previous = process.env.SHOW_PRICES;
    process.env.SHOW_PRICES = "1";
    const sku = visibleAndersonSkus().find((item) => item.sku === "TVL-059");
    assert.ok(sku);
    const previousShipping = sku.shippingCents;
    sku.shippingCents = null;
    try {
      const html = renderToStaticMarkup(
        createElement(AndersonProduct, { sku, origin: "http://127.0.0.1", showPrices: true }),
      );
      assert.equal(/\$\d/.test(html), false);
      const locked = renderToStaticMarkup(
        createElement(TeakCheckout, {
          productId: sku.sku,
          closed: false,
          closedLine: "Email us at {SUPPORT_EMAIL}.",
          supportEmail: "help@example.com",
          canOrder: false,
        }),
      );
      assert.equal(locked.includes("available to order yet"), true);
      const match = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
      assert.ok(match);
      const data = JSON.parse(match[1].replaceAll("\\u003c", "<")) as Record<string, unknown>;
      assert.equal("offers" in data, false);
      assert.equal(JSON.stringify(data).includes('"price"'), false);
    } finally {
      if (sku) sku.shippingCents = previousShipping;
      if (previous === undefined) delete process.env.SHOW_PRICES;
      else process.env.SHOW_PRICES = previous;
    }
  });
});

describe("SHOW_PRICES", () => {
  it("renders a product page with no dollar amount and no price key when the flag is unset", () => {
    const previous = process.env.SHOW_PRICES;
    delete process.env.SHOW_PRICES;
    try {
      const held = ANDERSON_SKUS.find((item) => item.sku === "SPA-3120");
      assert.ok(held);
      assert.equal(held.visible, false);
      const html = renderToStaticMarkup(createElement(AndersonProduct, { sku: held, origin: "http://127.0.0.1" }));
      assert.equal(/\$\d/.test(html), false);
      const priced = visibleAndersonSkus().find((item) => item.sku === "KC-033");
      assert.ok(priced);
      const open = renderToStaticMarkup(createElement(AndersonProduct, { sku: priced, origin: "http://127.0.0.1" }));
      assert.equal(open.includes("$354.00"), true);
      const match = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
      assert.ok(match);
      const data = JSON.parse(match[1].replaceAll("\\u003c", "<")) as Record<string, unknown>;
      assert.equal("price" in data, false);
      assert.equal(JSON.stringify(data).includes('"price"'), false);
    } finally {
      if (previous === undefined) delete process.env.SHOW_PRICES;
      else process.env.SHOW_PRICES = previous;
    }
  });
});

describe("closed checkout mailto", () => {
  it("hides the test banner and shows the closed panel with a tap-target email", () => {
    const html = renderToStaticMarkup(
      createElement(TeakCheckout, {
        productId: "KC-033",
        closed: true,
        closedLine: ANDERSON_CHECKOUT_CLOSED_LINE,
        supportEmail: "support@example.test",
      }),
    );
    assert.equal(html.includes(QA_TEST_BANNER), false);
    assert.match(html, /class="ap-checkout ap-closed-panel"/);
    assert.match(html, /Email us at/);
    assert.ok(html.includes('class="tap-target" href="mailto:support@example.test"'));
  });

  it("shows the test banner when checkout is open", () => {
    const html = renderToStaticMarkup(
      createElement(TeakCheckout, {
        productId: "KC-033",
        closed: false,
        closedLine: ANDERSON_CHECKOUT_CLOSED_LINE,
        supportEmail: "support@example.test",
        paymentNote: QA_TEST_BANNER,
      }),
    );
    assert.equal(html.includes(QA_TEST_BANNER), true);
    assert.equal(html.includes("ap-closed-panel"), false);
  });
});

describe("Anderson shelf lead", () => {
  it("stores a number when the lead is missing", () => {
    assert.equal(shelfLeadDays(null), 0);
    assert.equal(shelfLeadDays(5), 5);
    const database = new DatabaseSync(":memory:");
    database.exec("CREATE TABLE listings (ship_days_min INTEGER NOT NULL)");
    database.prepare("INSERT INTO listings (ship_days_min) VALUES (?)").run(shelfLeadDays(null));
    const row = database.prepare("SELECT ship_days_min FROM listings").get() as { ship_days_min: number };
    assert.equal(row.ship_days_min, 0);
  });
});

describe("verdict cards", () => {
  it("does not print dollar prices", () => {
    const text = [...KITCHEN_GUIDE_PICKS, ...HOLIDAY_GUIDE_PICKS].map((pick) => `${pick.name} ${pick.why}`).join("\n");
    assert.equal(text.includes("$"), false);
  });
});
