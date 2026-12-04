import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  ANDERSON_BAND_INTRO,
  ANDERSON_CHECKOUT_CLOSED_LINE,
  ANDERSON_FEE_GLANCE,
  ANDERSON_FEE_REFUND,
  ANDERSON_RETURNS_NOTE,
  ANDERSON_SELLER_LINE,
  ANDERSON_SHIPS_FROM,
  ANDERSON_SKUS,
  andersonPublicBlob,
  visibleAndersonSkus,
} from "./anderson-teak";
import { AndersonProduct } from "../components/anderson-product";
import { TeakCheckout } from "../components/teak-checkout";
import { HOLIDAY_GUIDE_PICKS, KITCHEN_GUIDE_PICKS } from "./aisle-pages";
import { QA_TEST_BANNER } from "./shelf-copy";

const BANNED = ["Prop 65", "California", "WARNING", "cancer", "reproductive"];

describe("Anderson SKU visibility", () => {
  it("hides KC-053 and BCA-055 and lists the 12 approved SKUs", () => {
    const visible = visibleAndersonSkus().map((sku) => sku.sku);
    assert.equal(visible.includes("KC-053"), false);
    assert.equal(visible.includes("BCA-055"), false);
    assert.equal(visible.length, 12);
    assert.deepEqual(
      ANDERSON_SKUS.filter((sku) => !sku.visible).map((sku) => sku.sku),
      ["KC-053", "BCA-055"],
    );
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
    ANDERSON_FEE_REFUND,
    ...visible.map(andersonPublicBlob),
  ].join("\n");

  it("uses 15 percent and never a percent sign beside 15", () => {
    const mark = "%";
    assert.match(ANDERSON_FEE_GLANCE, /15 percent/);
    assert.match(ANDERSON_FEE_REFUND, /15 percent/);
    assert.equal(blob.includes(`15${mark}`), false);
    assert.equal(new RegExp(`\\b15\\s*${mark}`).test(blob), false);
  });

  it("has no Prop 65 warning language and no 206 lb figure", () => {
    for (const word of BANNED) {
      assert.equal(blob.toLowerCase().includes(word.toLowerCase()), false, word);
    }
    assert.equal(blob.includes("206 lb"), false);
    assert.equal(blob.includes("Canoga"), false);
    assert.equal(blob.includes("Unit B"), false);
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

describe("TVL-059 product page", () => {
  it("includes the 154 lb top and never 206", () => {
    const sku = visibleAndersonSkus().find((item) => item.sku === "TVL-059");
    assert.ok(sku);
    const html = renderToStaticMarkup(createElement(AndersonProduct, { sku, origin: "http://127.0.0.1" })).replaceAll("&quot;", '"');
    assert.equal(html.includes("154 lb"), true);
    assert.equal(html.includes("206"), false);
    const sizeLine = `${sku.dimensions} · ${sku.weightLb} lb`;
    assert.equal(html.split(sizeLine).length - 1, 1);
  });
});

describe("SHOW_PRICES", () => {
  it("renders a product page with no dollar amount and no price key when the flag is unset", () => {
    const previous = process.env.SHOW_PRICES;
    delete process.env.SHOW_PRICES;
    try {
      const sku = visibleAndersonSkus().find((item) => item.sku === "TVL-059");
      assert.ok(sku);
      const html = renderToStaticMarkup(createElement(AndersonProduct, { sku, origin: "http://127.0.0.1" }));
      assert.equal(/\$\d/.test(html), false);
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
      }),
    );
    assert.equal(html.includes(QA_TEST_BANNER), true);
    assert.equal(html.includes("ap-closed-panel"), false);
  });
});

describe("verdict cards", () => {
  it("does not print dollar prices", () => {
    const text = [...KITCHEN_GUIDE_PICKS, ...HOLIDAY_GUIDE_PICKS].map((pick) => `${pick.name} ${pick.why}`).join("\n");
    assert.equal(text.includes("$"), false);
  });
});
