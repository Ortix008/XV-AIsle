import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AndersonProduct } from "../components/anderson-product";
import { ProductBuy } from "../components/product-buy";
import { Prop65Warning } from "../components/prop65-warning";
import { visibleAndersonSkus } from "./anderson-teak";
import { showsTeakProp65, teakProp65Skus } from "./prop65-skus";
import {
  PROP65_SYMBOL_ALT,
  PROP65_SYMBOL_PATH,
  PROP65_URL_LABEL,
  PROP65_WARNING_BEFORE_URL,
  PROP65_WARNING_HREF,
  PROP65_WARNING_TEXT,
  withoutProp65Exception,
} from "./prop65-warning";

const EXPECTED =
  "WARNING: Drilling, sawing, sanding or machining wood products can expose you to wood dust, a substance known to the State of California to cause cancer. Avoid inhaling wood dust or use a dust mask or other safeguards for personal protection. For more information go to www.P65Warnings.ca.gov/wood.";

function textOf(html: string) {
  return html.replace(/<[^>]+>/g, "").replaceAll("&quot;", '"').replaceAll("&#x27;", "'");
}

function warningText(html: string) {
  const match = html.match(/<p class="prop65-warning">([\s\S]*?)<\/p>/);
  assert.ok(match);
  return textOf(match[1]);
}

function buy(productId: string, title: string, description: string, image: string) {
  return renderToStaticMarkup(
    createElement(ProductBuy, {
      listing: {
        productId,
        sku: productId,
        title,
        description,
        image,
        supplierName: "Anderson Teak",
      },
      returnNote: "Returns go back to Anderson Teak's US warehouse.",
      shareHref: "https://x.com/intent/post",
      showPrices: false,
      woodWarning: showsTeakProp65(productId),
    }),
  );
}

describe("Prop 65 warning text", () => {
  it("is the box label, with no comma after information", () => {
    assert.equal(PROP65_WARNING_TEXT, EXPECTED);
    assert.equal(PROP65_WARNING_TEXT.includes("information,"), false);
    assert.equal(PROP65_WARNING_TEXT.includes("For more information go to www.P65Warnings.ca.gov/wood."), true);
    assert.equal(PROP65_WARNING_HREF, "https://www.P65Warnings.ca.gov/wood");
    assert.equal(PROP65_SYMBOL_PATH, "/art/prop65-warning-symbol.svg");
    assert.equal(PROP65_SYMBOL_ALT, "Warning");
  });

  it("renders the symbol directly before WARNING and links the URL", () => {
    const html = renderToStaticMarkup(createElement(Prop65Warning));
    assert.equal(html.includes(`src="${PROP65_SYMBOL_PATH}"`), true);
    assert.equal(html.includes(`alt="${PROP65_SYMBOL_ALT}"`), true);
    assert.equal(html.includes('width="100"'), true);
    assert.equal(html.includes('height="90"'), true);
    assert.equal(html.indexOf("<img") < html.indexOf("<strong>WARNING:</strong>"), true);
    assert.equal(html.includes(`href="${PROP65_WARNING_HREF}"`), true);
    assert.match(html, /www\.P65Warnings\.ca<wbr\s*\/?>\.gov\/wood/);
    assert.equal(html.includes("prop65-url"), false);
    assert.equal(html.includes("<h1"), false);
    assert.equal(html.includes("<h2"), false);
    assert.equal(html.includes("<details"), false);
    const text = textOf(html);
    assert.equal(text, EXPECTED);
    assert.equal(text.includes("information,"), false);
  });
});

describe("Prop 65 on the 12 teak SKUs", () => {
  it("shows the warning on every shop page and aisle product page", () => {
    const skus = teakProp65Skus();
    assert.equal(skus.length, 12);
    assert.equal(skus.includes("DS-3026"), true);
    assert.equal(skus.includes("SPA-3120"), true);
    assert.equal(showsTeakProp65("KC-053"), false);
    assert.equal(showsTeakProp65("pan-1"), false);
    const page = readFileSync(new URL("../app/shop/[productId]/page.tsx", import.meta.url), "utf8");
    assert.equal(page.includes("woodWarning={showsTeakProp65(listing.productId)}"), true);
    for (const sku of visibleAndersonSkus()) {
      const shop = buy(sku.sku, sku.name, sku.hook, sku.image.src);
      assert.equal(shop.includes('class="product-buy"'), true, sku.sku);
      assert.equal(shop.indexOf('class="prop65-warning"') > shop.indexOf('class="product-buy"'), true, sku.sku);
      assert.equal(warningText(shop), EXPECTED, sku.sku);
      assert.equal(shop.includes(`alt="${PROP65_SYMBOL_ALT}"`), true, sku.sku);
      assert.equal(shop.includes(`src="${PROP65_SYMBOL_PATH}"`), true, sku.sku);
      const aisle = renderToStaticMarkup(createElement(AndersonProduct, { sku, origin: "http://127.0.0.1" }));
      assert.equal(warningText(aisle), EXPECTED, sku.sku);
      const outside = withoutProp65Exception(aisle);
      assert.equal(/california/i.test(outside), false, sku.sku);
      assert.equal(/p65warnings/i.test(outside), false, sku.sku);
    }
  });

  it("stays in the buy box when the price and cart button are hidden", () => {
    const html = buy("KC-033", "Aston Kitchen Cart", "Extra counter space that rolls where you need it.", "/anderson/KC-033-800.webp");
    assert.equal(html.includes('class="product-price"'), false);
    assert.equal(html.includes("Continue to checkout"), false);
    assert.equal(html.includes("Add to cart"), false);
    assert.equal(warningText(html), EXPECTED);
    assert.equal(html.indexOf("prop65-warning") < html.indexOf("Coming soon"), true);
  });

  it("does not show on a non-teak product", () => {
    const html = buy("wheel", "Wheel", "A wheel.", "/art/products/6-inch-yoga-wheel.jpg");
    assert.equal(html.includes("prop65-warning"), false);
    assert.equal(html.includes("P65Warnings"), false);
    assert.equal(/california/i.test(html), false);
  });

  it("allows California and the P65 URL only inside this warning", () => {
    assert.equal(/california/i.test(withoutProp65Exception(EXPECTED)), false);
    assert.equal(/california/i.test(withoutProp65Exception(`Note. ${EXPECTED} Done.`)), false);
    assert.equal(/california/i.test(withoutProp65Exception("Known to the State of California.")), true);
    const linked = `<p>${PROP65_WARNING_BEFORE_URL}<a href="${PROP65_WARNING_HREF}">${PROP65_URL_LABEL}</a>.</p>`;
    assert.equal(/california/i.test(withoutProp65Exception(linked)), false);
    assert.equal(/p65warnings/i.test(withoutProp65Exception(linked)), false);
    assert.equal(/p65warnings/i.test(withoutProp65Exception("See www.P65Warnings.ca.gov/wood")), true);
  });
});

describe("Prop 65 symbol styles", () => {
  it("uses the symbol box and wraps the URL without a hard-coded color", () => {
    const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
    const start = css.indexOf(".prop65-warning {");
    const end = css.indexOf(".ap-offer {");
    assert.equal(start > 0 && end > start, true);
    const block = css.slice(start, end);
    assert.match(block, /overflow-wrap:\s*anywhere/);
    assert.equal(block.includes("prop65-url"), false);
    assert.equal(block.includes("10.5em"), false);
    assert.match(block, /height:\s*1\.25em/);
    assert.match(block, /min-height:\s*20px/);
    assert.match(block, /width:\s*auto/);
    assert.match(block, /display:\s*inline-block/);
    assert.match(block, /vertical-align:\s*-0\.15em/);
    assert.match(block, /margin-right:\s*0\.375em/);
    assert.equal(/opacity\s*:/.test(block), false);
    assert.equal(/filter\s*:/.test(block), false);
    assert.equal(block.includes("currentColor"), false);
    assert.equal(block.includes("#"), false);
  });
});
