import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { publishedLlmsTxt } from "./llms-public";
import {
  agentCatalogDocument,
  agentCatalogItems,
  catalogDeliveryEstimate,
  catalogItemBySku,
  catalogLlmsSkuLine,
  catalogProductJsonLd,
  catalogRecallLine,
  catalogReturnsLine,
  verifiedFactsRows,
} from "./agent-catalog";
import { visibleAmericanDogSkus } from "./american-dog";
import { isAmericanDogSku } from "./american-dog-ids";
import { visibleAndersonSkus } from "./anderson-teak";
import {
  ELAVERIX_DELIVERY_ESTIMATE,
  elaverixReturnsFact,
  elaverixSitemapPaths,
  visibleElaverixSkus,
} from "./elaverix";
import { isElaverixSku } from "./elaverix-ids";
import {
  ALPCOUR_DELIVERY_ESTIMATE,
  ALPCOUR_RETURNS_FACT,
  ALPCOUR_SHIPS_FROM,
  ALPCOUR_SHIPS_TO,
  alpcourSitemapPaths,
  visibleAlpcourSkus,
} from "./alpcour";
import { isAlpcourSku } from "./alpcour-ids";
import { teakHolidayBannerEnabled } from "./teak-copy";
import { liveAislePaths } from "./amazon-aisles";
import { HOW_WE_JUDGE_PATH } from "./aisle-pages";
import { americanDogSitemapPaths } from "./american-dog";
import { andersonSitemapPaths } from "./anderson-teak";
import { directBrandSitemapPaths } from "./direct-brands";
import { sitemapPagePaths } from "./sitemap-paths";
import AboutPage, { metadata as aboutMeta } from "@/app/about/page";
import SellersPage, { metadata as sellersMeta } from "@/app/sellers/page";
import { VerifiedFacts } from "@/components/verified-facts";
import { MISSION, VISION } from "./mission-vision";

process.env.DATABASE_PATH = join(mkdtempSync(join(tmpdir(), "xvaisle-agent-ready-")), "store.sqlite");

const BANNED = ["fr", "ee"].join("");
const EM_DASH = "\u2014";
const EN_DASH = "\u2013";
const MANUFACTURED = ["KC-033", "CT-4320", "TVL-059"] as const;

function wholeWord(text: string, word: string) {
  return new RegExp(`(?:^|[^A-Za-z0-9])${word}(?:$|[^A-Za-z0-9])`, "i").test(text);
}

function assertCleanCopy(label: string, text: string) {
  assert.equal(wholeWord(text, BANNED), false, `${label} has banned whole word`);
  assert.equal(text.includes(EM_DASH), false, `${label} has em dash`);
  assert.equal(text.includes(EN_DASH), false, `${label} has en dash`);
}

describe("agent-ready catalog mismatch", () => {
  it("keeps catalog.json, JSON-LD, llms.txt, and Verified Facts aligned for all 8 SKUs", () => {
    const items = agentCatalogItems();
    assert.equal(items.length, 23);
    assert.equal(visibleAndersonSkus().length, 8);
    assert.equal(visibleAmericanDogSkus().length, 6);
    assert.equal(visibleElaverixSkus().length, 7);
    assert.equal(visibleAlpcourSkus().length, 2);
    const llms = publishedLlmsTxt();
    const catalog = agentCatalogDocument("2026-12-21T00:00:00.000Z");
    for (const item of items) {
      const jsonLd = catalogProductJsonLd(item, true);
      const offers = jsonLd.offers as {
        url: string;
        price: string;
        availability: string;
        shippingDetails: {
          deliveryTime: {
            handlingTime: { minValue: number; maxValue: number };
            transitTime: { minValue: number; maxValue: number };
          };
        };
        hasMerchantReturnPolicy: { merchantReturnDays: number };
      };
      const facts = verifiedFactsRows(item);
      const fact = (label: string) => facts.find((row) => row.label === label)?.value ?? "";
      const catalogRow = catalog.items.find((row) => row.sku === item.sku);
      assert.ok(catalogRow, item.sku);
      assert.equal(catalogRow.price, item.price);
      assert.equal(catalogRow.availability, item.availability);
      assert.equal(catalogRow.url, item.url);
      assert.deepEqual(catalogRow.handling_days, item.handling_days);
      assert.deepEqual(catalogRow.transit_days, item.transit_days);
      assert.equal(catalogRow.returns.window_days, isElaverixSku(item.sku) ? 1 : 14);
      assert.equal(item.price_checked_on, "2026-12-30", item.sku);
      assert.equal(catalogRow.price_checked_on, "2026-12-30", item.sku);
      if (item.recall_check) {
        assert.equal(catalogRow.recall_check?.checked_on, item.recall_check.checked_on);
      } else {
        assert.equal(catalogRow.recall_check, undefined);
      }
      assert.equal(jsonLd.sku, item.sku);
      assert.equal(offers.url, item.url);
      assert.equal(offers.price, item.price.toFixed(2));
      assert.equal(offers.availability, item.availability === "InStock" ? "https://schema.org/InStock" : "https://schema.org/OutOfStock");
      assert.equal(offers.shippingDetails.deliveryTime.handlingTime.minValue, item.handling_days[0]);
      assert.equal(offers.shippingDetails.deliveryTime.handlingTime.maxValue, item.handling_days[1]);
      assert.equal(offers.shippingDetails.deliveryTime.transitTime.minValue, item.transit_days[0]);
      assert.equal(offers.shippingDetails.deliveryTime.transitTime.maxValue, item.transit_days[1]);
      assert.equal(offers.hasMerchantReturnPolicy.merchantReturnDays, item.returns.window_days);
      assert.equal(llms.includes(catalogLlmsSkuLine(item)), true, item.sku);
      assert.equal(llms.includes(item.url), true, item.url);
      assert.equal(fact("Price").startsWith(`$${item.price.toFixed(2)}`), true);
      assert.equal(fact("Availability"), item.availability === "InStock" ? "In stock" : "Currently unavailable");
      if (isAmericanDogSku(item.sku)) {
        assert.equal(item.ships_from.verified_on, "2026-12-22", item.sku);
        assert.equal(fact("Ships from"), "American Dog, Denver, CO");
        assert.equal(fact("Ships to"), "US addresses only");
        assert.equal(fact("Delivery estimate"), "5 to 7 business days processing, plus 3 to 5 business days US shipping");
        assert.equal(fact("Returns"), "14 days from delivery (original packaging and box required)");
      } else if (isElaverixSku(item.sku)) {
        assert.equal(fact("Made by"), "Elaverix Party Studio");
        assert.equal(fact("Ships to"), "US addresses only");
        assert.equal(fact("Delivery estimate"), ELAVERIX_DELIVERY_ESTIMATE);
        assert.equal(fact("Returns"), elaverixReturnsFact(item.sku));
        assert.equal(item.returns.method, "photo by email, nothing to send back");
        assert.equal(item.returns.refund, "replacement, or a full refund if a replacement won't arrive in time");
        assert.equal("returnMethod" in offers.hasMerchantReturnPolicy, false);
        assert.equal(item.price_checked_on, "2026-12-30");
        assert.equal(item.ships_from.verified_on, "2026-12-23");
      } else if (isAlpcourSku(item.sku)) {
        assert.equal(item.ships_from.verified_on, "2026-12-29", item.sku);
        assert.equal(item.recall_check?.checked_on, "2026-12-29", item.sku);
        assert.equal(fact("Ships from"), ALPCOUR_SHIPS_FROM);
        assert.equal(fact("Ships to"), ALPCOUR_SHIPS_TO);
        assert.equal(fact("Delivery estimate"), ALPCOUR_DELIVERY_ESTIMATE);
        assert.equal(fact("Returns"), ALPCOUR_RETURNS_FACT);
      } else {
        assert.equal(fact("Delivery estimate"), catalogDeliveryEstimate(item));
        assert.equal(fact("Returns"), catalogReturnsLine());
        assert.equal(fact("Safety check"), catalogRecallLine(item));
        assert.equal(item.ships_from.verified_on, "2026-12-04", item.sku);
        assert.equal(item.recall_check?.checked_on, "2026-12-04", item.sku);
      }
      const html = renderToStaticMarkup(createElement(VerifiedFacts, { sku: item.sku }));
      assert.match(html, /Verified Facts/);
      assert.match(html, /<section class="vf-block"/);
      if (isAmericanDogSku(item.sku)) {
        assert.equal(html.includes("American Dog, Denver, CO"), true);
        assert.equal(html.includes("Anderson Teak returns"), false);
      } else if (isElaverixSku(item.sku)) {
        assert.equal(html.includes("Elaverix Party Studio"), true);
        assert.equal(html.includes(ELAVERIX_DELIVERY_ESTIMATE), true);
        assert.equal(html.includes("Anderson Teak returns"), false);
      } else if (isAlpcourSku(item.sku)) {
        assert.equal(html.includes(ALPCOUR_SHIPS_FROM), true);
        assert.equal(html.includes(ALPCOUR_DELIVERY_ESTIMATE), true);
        assert.equal(html.includes(ALPCOUR_RETURNS_FACT), true);
        assert.equal(html.includes("Anderson Teak returns"), false);
      } else {
        assert.equal(html.includes(catalogDeliveryEstimate(item)), true);
        assert.equal(html.includes("Leaves the warehouse in about"), true);
      }
      assert.equal(html.includes(EM_DASH), false);
      assert.equal(html.includes(EN_DASH), false);
    }
  });
});

describe("sitemap about and sellers", () => {
  it("lists /about and /sellers, 44 unique URLs, and no duplicate Anderson SKUs", async () => {
    const { sitemapListsProduct } = await import("../app/sitemap");
    const { listPublished } = await import("./server/store");
    const { ensureAndersonListings } = await import("./server/anderson-shelf");
    const { getDb } = await import("./server/db");
    const { publicGridListings } = await import("./server/shop-catalog");
    ensureAndersonListings(getDb());
    const origin = "https://xvaisle.com";
    const listings = publicGridListings();
    const urls = [
      ...sitemapPagePaths(listings).map((path) => `${origin}${path}`),
      ...liveAislePaths().map((path) => `${origin}${path}`),
      `${origin}${HOW_WE_JUDGE_PATH}`,
      ...andersonSitemapPaths().map((path) => `${origin}${path}`),
      ...directBrandSitemapPaths().map((path) => `${origin}${path}`),
      ...americanDogSitemapPaths().map((path) => `${origin}${path}`),
      ...elaverixSitemapPaths().map((path) => `${origin}${path}`),
      ...alpcourSitemapPaths().map((path) => `${origin}${path}`),
      ...listPublished()
        .filter(sitemapListsProduct)
        .map((listing) => `${origin}/shop/${listing.productId}`),
    ];
    assert.equal(urls.includes("https://xvaisle.com/about"), true);
    assert.equal(urls.includes("https://xvaisle.com/sellers"), true);
    assert.equal(urls.includes("https://xvaisle.com/assay"), true);
    assert.equal(new Set(urls).size, urls.length);
    assert.equal(urls.length, 44);
    for (const sku of visibleAmericanDogSkus()) {
      assert.equal(urls.includes(`${origin}/shop/${sku.sku}`), true, sku.sku);
    }
    for (const sku of visibleElaverixSkus()) {
      assert.equal(urls.includes(`${origin}/shop/${sku.sku}`), true, sku.sku);
    }
    for (const sku of visibleAlpcourSkus()) {
      assert.equal(urls.includes(`${origin}/shop/${sku.sku}`), true, sku.sku);
    }
    for (const sku of visibleAndersonSkus()) {
      assert.equal(urls.filter((url) => url.endsWith(`/${sku.sku}`)).length, 1, sku.sku);
      assert.equal(urls.includes(`${origin}/shop/${sku.sku}`), false, sku.sku);
    }
  });
});

describe("terms, copy hygiene, and holiday flag", () => {
  it("updates /shop/terms to December 21, 2026 live checkout wording", () => {
    const source = readFileSync("src/app/shop/terms/page.tsx", "utf8");
    const config = readFileSync("next.config.ts", "utf8");
    assert.equal(source.includes("December 21, 2026"), true);
    assert.equal(source.includes("November 30, 2026"), false);
    assert.equal(source.includes("Checkout on xvaisle.com isn't open right now"), false);
    assert.equal(source.includes("Items marked Sold by XV-AIsle can be purchased directly on xvaisle.com."), true);
    assert.equal(source.includes("Some aisles include handpicked partner links that take you to another store"), true);
    assert.equal(config.includes('source: "/terms"') && config.includes('destination: "/shop/terms"'), true);
    assertCleanCopy("terms", source);
  });

  it("keeps new public copy free of banned words, dashes, and false teak claims", () => {
    const about = renderToStaticMarkup(createElement(AboutPage));
    const sellers = renderToStaticMarkup(createElement(SellersPage));
    const llms = publishedLlmsTxt();
    const catalog = JSON.stringify(agentCatalogDocument("2026-12-21T00:00:00.000Z"));
    const facts = visibleAndersonSkus()
      .map((sku) => renderToStaticMarkup(createElement(VerifiedFacts, { sku: sku.sku })))
      .join("\n");
    const terms = readFileSync("src/app/shop/terms/page.tsx", "utf8");
    for (const [label, text] of [
      ["about", about],
      ["sellers", sellers],
      ["llms", llms],
      ["catalog", catalog],
      ["facts", facts],
      ["terms", terms],
    ] as const) {
      assertCleanCopy(label, text);
    }
    assert.equal(aboutMeta.title, "About Us · XV-AIsle");
    assert.equal(sellersMeta.title, "Sell with XV-AIsle · XV-AIsle");
    assert.equal(about.includes("XV-AIsle LLC"), true);
    assert.equal(about.includes("Florida LLC"), true);
    assert.equal(about.includes("Verified US Entity"), false);
    assert.equal(about.includes("7901 4th St N, STE 300, St. Petersburg, FL 33702"), true);
    assert.equal(about.includes(">Xavier Ortiz<"), true);
    assert.equal(about.includes(">Xavier<"), false);
    assert.equal(about.includes(MISSION), true);
    assert.equal(about.includes(VISION.replaceAll("'", "&#x27;")), true);
    assert.equal(String(aboutMeta.description ?? "").includes("founded by Xavier Ortiz"), true);
    assert.equal(sellers.includes("LIVE AISLE PREVIEW"), false);
    assert.equal(sellers.includes("Founding Partner Showcase"), false);
    assert.equal(sellers.includes("Become a Founding Partner"), false);
    assert.equal(sellers.includes("Our Five Focused Lanes"), true);
    assert.equal(sellers.includes("Our Four Focused Lanes"), false);
    assert.equal(sellers.includes("Our Three Focused Lanes"), false);
    assert.equal(
      sellers.includes("Everyday furniture, patio and kitchen pieces, and practical gifts built to last."),
      true,
    );
    assert.equal(sellers.includes("pet gear, and practical gifts"), false);
    assert.equal(sellers.includes("Events, Party &amp; Crafts"), true);
    assert.equal(
      sellers.includes(
        "Custom party decor, weddings, birthdays, event styling, and handmade personalized crafts.",
      ),
      true,
    );
    assert.equal(sellers.includes(">Pets<"), true);
    assert.equal(
      sellers.includes("Durable US-made dog beds, crate pads, and everyday pet gear built to last."),
      true,
    );
    assert.equal(/\bbanquet\b/i.test(sellers), false);
    assert.equal(llms.includes("Our Three Focused Lanes"), false);
    assert.equal(llms.includes("Our Four Focused Lanes"), false);
    assert.equal(llms.includes("Our Five Focused Lanes"), false);
    assert.equal(llms.includes("https://xvaisle.com/catalog.json"), true);
    assert.equal(llms.includes("As an Amazon Associate I earn from qualifying purchases."), true);
    for (const sku of MANUFACTURED) {
      const item = catalogItemBySku(sku);
      assert.ok(item);
      assert.equal(item.manufacturedWood, true);
      assert.equal(item.material, "manufactured wood");
      assert.equal(/\bsolid teak\b/i.test(item.summary), false, sku);
      const skuLine = llms.split("\n").find((line) => line.includes(`/${sku}`)) ?? "";
      assert.equal(/\bsolid teak\b/i.test(skuLine), false, sku);
      assert.equal(skuLine.toLowerCase().includes("manufactured wood"), true, sku);
      const html = renderToStaticMarkup(createElement(VerifiedFacts, { sku }));
      assert.equal(/\bsolid teak\b/i.test(html), false, sku);
    }
  });

  it("gates catalog, JSON-LD, and Verified Facts on checkout buyability", async () => {
    const previousCheckout = process.env.CHECKOUT_OPEN;
    const previousKey = process.env.STRIPE_SECRET_KEY;
    const { GET } = await import("../app/catalog.json/route");
    try {
      process.env.CHECKOUT_OPEN = "1";
      process.env.STRIPE_SECRET_KEY = "sk_test_catalog_buyable";
      const openItems = agentCatalogItems();
      const openDoc = (await (await GET()).json()) as { items: { sku: string; availability: string }[] };
      for (const item of openItems) {
        assert.equal(item.availability, "InStock", item.sku);
        const row = openDoc.items.find((entry) => entry.sku === item.sku);
        assert.equal(row?.availability, "InStock", item.sku);
        const offers = catalogProductJsonLd(item, true).offers as { availability: string };
        assert.equal(offers.availability, "https://schema.org/InStock", item.sku);
        const html = renderToStaticMarkup(createElement(VerifiedFacts, { sku: item.sku }));
        assert.equal(html.includes("In stock"), true, item.sku);
        assert.equal(html.includes("Currently unavailable"), false, item.sku);
      }

      process.env.CHECKOUT_OPEN = "0";
      const closedItems = agentCatalogItems();
      const closedDoc = (await (await GET()).json()) as { items: { sku: string; availability: string }[] };
      for (const item of closedItems) {
        assert.equal(item.availability, "OutOfStock", item.sku);
        const row = closedDoc.items.find((entry) => entry.sku === item.sku);
        assert.equal(row?.availability, "OutOfStock", item.sku);
        const offers = catalogProductJsonLd(item, true).offers as { availability: string };
        assert.equal(offers.availability, "https://schema.org/OutOfStock", item.sku);
        const html = renderToStaticMarkup(createElement(VerifiedFacts, { sku: item.sku }));
        assert.equal(html.includes("Currently unavailable"), true, item.sku);
        assert.equal(html.includes(">In stock<"), false, item.sku);
      }
    } finally {
      if (previousCheckout === undefined) delete process.env.CHECKOUT_OPEN;
      else process.env.CHECKOUT_OPEN = previousCheckout;
      if (previousKey === undefined) delete process.env.STRIPE_SECRET_KEY;
      else process.env.STRIPE_SECRET_KEY = previousKey;
    }
  });

  it("keeps TEAK_HOLIDAY_BANNER off by default", () => {
    assert.equal(teakHolidayBannerEnabled(undefined), false);
    assert.equal(teakHolidayBannerEnabled(""), false);
    assert.equal(process.env.TEAK_HOLIDAY_BANNER === "1", false);
  });
});
