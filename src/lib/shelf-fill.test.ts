import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AisleDetail } from "../components/amazon-aisles";
import AislePage from "../app/aisles/[slug]/page";
import { ANDERSON_SKUS, visibleAndersonSkus } from "./anderson-teak";
import { AMAZON_AISLES, AMAZON_PAID_LINK_LABEL, liveAisles, llmsTxt } from "./amazon-aisles";
import { parseListingRoute } from "./order-flags";
import { SHELF_AMAZON_ROWS } from "./shelf-amazon";
import { SHELF_FILL_ROWS, nonAmazonBeforeAmazon, shelfDisplayOrder } from "./shelf-fill";
import { shopperSkuCheckoutRefused } from "./teak-buy";
import { skuCheckoutRefused, skuShowsPrice } from "./sku-price";
import { HOLIDAY_SHIP_NOTE, TEAK_DELIVERY_LINE, TEAK_SHIP_REFUSAL_MSG, holidayShipNote } from "./teak-copy";
import { TEAK_EXCLUDED_ADDRESS, teakDestinationMessage } from "./teak-shopper-lines";

const PULLED = "B08R6KMBQT";

function ny(month: number, day: number) {
  return new Date(Date.UTC(2026, month - 1, day, 17, 0, 0));
}

describe("shelf fill rows", () => {
  it("keeps Dan's cleared rows and drops the held ones", () => {
    assert.equal(SHELF_FILL_ROWS.length, 58);
    const blob = JSON.stringify(SHELF_FILL_ROWS);
    assert.equal(blob.includes(PULLED), false);
    assert.equal(blob.toLowerCase().includes("apollo"), false);
    assert.equal(SHELF_FILL_ROWS.filter((row) => row.type === "amazon").length, 16);
    assert.deepEqual(
      SHELF_AMAZON_ROWS.map((row) => row.asin),
      SHELF_FILL_ROWS.filter((row) => row.type === "amazon").map((row) => row.asin),
    );
    assert.equal(SHELF_FILL_ROWS.filter((row) => row.type === "pod").length, 38);
    assert.equal(SHELF_FILL_ROWS.filter((row) => row.type === "dropship").length, 4);
    for (const row of SHELF_FILL_ROWS) {
      assert.equal(row.imageUrl, null);
      assert.equal(row.priceLive, false);
      if (row.type === "amazon") {
        assert.equal(row.paidLink, true);
        assert.equal(row.priceDisplay.includes("See price on Amazon"), true);
      } else {
        assert.equal(row.paidLink, false);
      }
    }
  });

  it("puts non-Amazon rows before Amazon rows on every aisle", () => {
    const slugs = [...new Set(SHELF_FILL_ROWS.map((row) => row.aisle))];
    for (const slug of slugs) {
      assert.equal(nonAmazonBeforeAmazon(slug), true, slug);
      const shown = shelfDisplayOrder(slug);
      const amazonAt = shown.findIndex((row) => row.type === "amazon");
      if (amazonAt < 0) continue;
      assert.equal(shown.slice(0, amazonAt).some((row) => row.type === "amazon"), false, slug);
    }
    const tools = shelfDisplayOrder("auto-tools-gear");
    const nocry = tools.findIndex((row) => row.title.includes("NOCRY"));
    const firstAmazon = tools.findIndex((row) => row.type === "amazon");
    assert.equal(nocry >= 0 && nocry < firstAmazon, true);
  });

  it("keeps supplier domains off shopper pages", async () => {
    const domains = ["print" + "ify.com", "print" + "ful.com", "faire.com"] as const;
    const pages = [
      ...AMAZON_AISLES.map((aisle) => renderToStaticMarkup(createElement(AisleDetail, { aisle }))),
      renderToStaticMarkup(await AislePage({ params: Promise.resolve({ slug: "events-party-crafts" }) })),
      renderToStaticMarkup(await AislePage({ params: Promise.resolve({ slug: "home-and-gifts" }) })),
      llmsTxt(),
    ].join("\n");
    for (const domain of domains) assert.equal(pages.toLowerCase().includes(domain), false, domain);
    assert.equal(pages.includes(AMAZON_PAID_LINK_LABEL), true);
    assert.equal(pages.includes(PULLED), false);
    assert.equal(liveAisles().every((aisle) => aisle.items.length > 0), true);
    assert.equal(SHELF_FILL_ROWS.some((row) => row.type !== "amazon"), true);
  });
});

describe("rollback sha", () => {
  it("requires a 40-character lowercase sha", () => {
    const script = "scripts/rollback-pull.sh";
    const usage = "an explicit full sha is required";
    for (const arg of ["", "main", "ABC", "a".repeat(39), "A".repeat(40), "g".repeat(40)]) {
      let message = "";
      try {
        execFileSync("sh", [script, arg], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
      } catch (error) {
        const failed = error as { status?: number; stderr?: string };
        assert.equal(failed.status, 2, arg);
        message = failed.stderr ?? "";
      }
      assert.equal(message.includes(usage), true, arg);
      assert.equal(message.includes("no previous sha"), false, arg);
    }
  });
});

describe("Genie copy", () => {
  it("matches the approved shipping and holiday strings exactly", () => {
    assert.equal(
      TEAK_SHIP_REFUSAL_MSG,
      "Sorry, this item can't ship to that address. We can deliver it to street addresses in the contiguous U.S. only, not to Alaska, Hawaii, U.S. territories, PO boxes or APO/FPO addresses.",
    );
    assert.equal(
      HOLIDAY_SHIP_NOTE,
      "Holiday note: orders placed Dec 24–28 or Dec 31–Jan 4 ship once our supplier reopens, so allow a few extra days.",
    );
    assert.equal(TEAK_SHIP_REFUSAL_MSG.includes("–") || HOLIDAY_SHIP_NOTE.includes("–"), true);
    assert.equal(HOLIDAY_SHIP_NOTE.includes("–"), true);
    assert.equal(TEAK_EXCLUDED_ADDRESS, TEAK_SHIP_REFUSAL_MSG);
    assert.equal(TEAK_DELIVERY_LINE, "Ships in 5–10 business days.");
  });
});

describe("per-SKU price switch", () => {
  it("hides a price unless the flag and an approved price are both on", () => {
    assert.equal(skuShowsPrice({ priceLive: false, approvedCents: 100, showPrices: true }), false);
    assert.equal(skuShowsPrice({ priceLive: true, approvedCents: 100, showPrices: false }), false);
    assert.equal(skuShowsPrice({ priceLive: true, approvedCents: 100, showPrices: true }), true);
    assert.equal(skuShowsPrice({ priceLive: true, approvedCents: null, showPrices: true }), false);
    assert.equal(
      skuShowsPrice({ priceLive: true, approvedCents: 100, showPrices: false, globalOffExempt: true }),
      true,
    );
    assert.equal(skuCheckoutRefused({ priceLive: false, checkoutOpen: true, showPrices: true, approvedCents: 100 }), true);
    assert.equal(skuCheckoutRefused({ priceLive: true, checkoutOpen: true, showPrices: true, approvedCents: 100 }), false);
  });

  it("prices exactly eight teak SKUs and holds the rest", () => {
    const previousPrices = process.env.SHOW_PRICES;
    const previousCheckout = process.env.CHECKOUT_OPEN;
    delete process.env.SHOW_PRICES;
    process.env.CHECKOUT_OPEN = "1";
    try {
      const priced = visibleAndersonSkus().filter((sku) => !shopperSkuCheckoutRefused({ productId: sku.sku }));
      assert.deepEqual(
        priced.map((sku) => sku.sku).sort(),
        ["CT-4320", "DS-3026", "KC-033", "LS-024", "PL-001", "TB-020MS", "TBF-5080R", "TVL-059"],
      );
      assert.equal(priced.length, 8);
      assert.equal(shopperSkuCheckoutRefused({ productId: "WDH-047" }), true);
      assert.equal(shopperSkuCheckoutRefused({ productId: "SPA-5050" }), true);
      assert.equal(shopperSkuCheckoutRefused({ productId: "SPA-6161" }), true);
      assert.equal(shopperSkuCheckoutRefused({ productId: "SPA-3120" }), true);
      assert.equal(ANDERSON_SKUS.find((sku) => sku.sku === "WDH-047")?.visible, false);
      assert.equal(priced.find((sku) => sku.sku === "KC-033")?.mapCents, 35400);
    } finally {
      if (previousPrices === undefined) delete process.env.SHOW_PRICES;
      else process.env.SHOW_PRICES = previousPrices;
      if (previousCheckout === undefined) delete process.env.CHECKOUT_OPEN;
      else process.env.CHECKOUT_OPEN = previousCheckout;
    }
  });
});

describe("teak shipping refusal", () => {
  it("refuses territories, PO boxes, and APO addresses, and accepts a Florida street", () => {
    for (const region of ["AK", "HI", "PR", "GU", "VI", "AS", "MP", "UM", "AA", "AE", "AP"]) {
      assert.equal(teakDestinationMessage("US", region, "33101", "1 Main St"), TEAK_SHIP_REFUSAL_MSG, region);
    }
    assert.equal(
      teakDestinationMessage("US", "FL", "33101", "PO Box 12"),
      TEAK_SHIP_REFUSAL_MSG,
    );
    assert.equal(
      teakDestinationMessage("US", "FL", "33101", "P.O. Box 12"),
      TEAK_SHIP_REFUSAL_MSG,
    );
    assert.equal(
      teakDestinationMessage("US", "FL", "33101", "Post Office Box 12"),
      TEAK_SHIP_REFUSAL_MSG,
    );
    assert.equal(teakDestinationMessage("US", "FL", "33101", "APO AE 09012"), TEAK_SHIP_REFUSAL_MSG);
    assert.equal(teakDestinationMessage("US", "FL", "33101", "1 Ocean Dr"), null);
  });
});

describe("holiday ship note", () => {
  it("covers the inclusive New York windows and the days beside them", () => {
    assert.equal(holidayShipNote(ny(12, 23)), null);
    assert.equal(holidayShipNote(ny(12, 24)), HOLIDAY_SHIP_NOTE);
    assert.equal(holidayShipNote(ny(12, 28)), HOLIDAY_SHIP_NOTE);
    assert.equal(holidayShipNote(ny(12, 29)), null);
    assert.equal(holidayShipNote(ny(12, 31)), HOLIDAY_SHIP_NOTE);
    assert.equal(holidayShipNote(ny(1, 1)), HOLIDAY_SHIP_NOTE);
    assert.equal(holidayShipNote(ny(1, 4)), HOLIDAY_SHIP_NOTE);
    assert.equal(holidayShipNote(ny(1, 5)), null);
  });
});

describe("teak manual queue", () => {
  it("keeps a paid teak order on the manual route for the owner to place", () => {
    assert.equal(parseListingRoute(null), "manual");
    assert.equal(parseListingRoute(undefined), "manual");
    const store = readFileSync(new URL("./server/store.ts", import.meta.url), "utf8");
    assert.equal(store.includes("case \"manual\":"), true);
    assert.equal(store.includes("status = 'needs_placing'"), true);
    assert.equal(store.includes("Paid. We're placing this with the supplier."), true);
    const shelf = readFileSync(new URL("./server/anderson-shelf.ts", import.meta.url), "utf8");
    assert.equal(shelf.includes("route"), false);
  });
});
