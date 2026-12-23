import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { visibleAndersonSkus } from "./anderson-teak";
import { indexNowKeyBody } from "./indexnow";
import { aisleSeo, canonicalUrl, collectionPageJsonLd, describedMetadata, HOME_DESCRIPTION, homeJsonLd, homeMetadata } from "./page-seo";
import { SITEMAP_EXCLUDED, SITEMAP_LASTMOD, SITEMAP_PATHS, sitemapEntry, sitemapPagePaths } from "./sitemap-paths";

describe("Anderson offers stay behind SHOW_PRICES", () => {
  it("omits offers while prices are hidden and includes shipping and returns when they are on", async () => {
    const { andersonOfferJsonLd, LOWER_48_REGIONS } = await import("./anderson-teak");
    const sku = visibleAndersonSkus().find((item) => item.sku === "KC-033");
    assert.ok(sku);
    const hidden = andersonOfferJsonLd(sku, "https://xvaisle.com", false, true);
    assert.equal("offers" in hidden, false);
    assert.equal(JSON.stringify(hidden).includes("price"), false);
    const shown = andersonOfferJsonLd(sku, "https://xvaisle.com", true, true);
    const offers = shown.offers as {
      price: string;
      priceCurrency: string;
      availability: string;
      url: string;
      seller: { name: string };
      itemCondition: string;
      shippingDetails: {
        shippingRate: { value: string; currency: string };
        shippingDestination: { addressCountry: string; addressRegion: string[] };
        deliveryTime: { handlingTime: { maxValue: number }; transitTime: { minValue: number; maxValue: number } };
      };
      hasMerchantReturnPolicy: { merchantReturnDays: number; returnFees: string; returnMethod: string; returnPolicyCategory: string };
    };
    assert.equal(offers.priceCurrency, "USD");
    assert.equal(offers.price, (sku.mapCents / 100).toFixed(2));
    assert.equal(offers.availability, "https://schema.org/InStock");
    assert.equal(offers.url, "https://xvaisle.com/aisles/anderson-teak/KC-033");
    assert.equal(offers.seller.name, "XV-AIsle");
    assert.equal(offers.shippingDetails.shippingRate.value, "0");
    assert.equal(offers.shippingDetails.shippingRate.currency, "USD");
    assert.equal(offers.shippingDetails.shippingDestination.addressCountry, "US");
    assert.equal(offers.shippingDetails.shippingDestination.addressRegion.includes("AK"), false);
    assert.equal(offers.shippingDetails.shippingDestination.addressRegion.includes("HI"), false);
    assert.equal(offers.shippingDetails.shippingDestination.addressRegion.includes("PR"), false);
    assert.equal(offers.shippingDetails.shippingDestination.addressRegion.length, LOWER_48_REGIONS.length);
    assert.equal(offers.hasMerchantReturnPolicy.merchantReturnDays, 14);
    assert.equal(offers.itemCondition, "https://schema.org/NewCondition");
    assert.equal(offers.shippingDetails.deliveryTime.handlingTime.maxValue, sku.leadBusinessDays);
    assert.equal(offers.shippingDetails.deliveryTime.transitTime.minValue, 3);
    assert.equal(offers.shippingDetails.deliveryTime.transitTime.maxValue, 5);
    assert.equal(offers.hasMerchantReturnPolicy.returnFees, "https://schema.org/ReturnFeesCustomerResponsibility");
    assert.equal(offers.hasMerchantReturnPolicy.returnMethod, "https://schema.org/ReturnByMail");
    assert.match(offers.hasMerchantReturnPolicy.returnPolicyCategory, /MerchantReturnFiniteReturnWindow$/);
    const banned = ["fr", "ee"].join("");
    assert.equal(JSON.stringify(shown).toLowerCase().includes(banned), false);
  });
});

describe("per-page descriptions and canonicals", () => {
  it("uses one description line for meta, open graph and twitter", () => {
    const home = homeMetadata();
    assert.equal(home.description, HOME_DESCRIPTION);
    assert.equal(home.openGraph && "description" in home.openGraph ? home.openGraph.description : "", HOME_DESCRIPTION);
    assert.equal(home.twitter && "description" in home.twitter ? home.twitter.description : "", HOME_DESCRIPTION);
    assert.equal(home.title, "Everyday Home Goods and Teak Furniture · XV-AIsle");
    const homeImages = home.openGraph && "images" in home.openGraph ? home.openGraph.images : undefined;
    assert.ok(homeImages);
    assert.equal(home.twitter && "card" in home.twitter ? home.twitter.card : "", "summary_large_image");
    const events = aisleSeo("events-party-crafts");
    assert.ok(events);
    const meta = describedMetadata(events.description, events.title, canonicalUrl("/aisles/events-party-crafts"));
    assert.equal(meta.description, meta.openGraph && "description" in meta.openGraph ? meta.openGraph.description : "");
    assert.equal(meta.description, meta.twitter && "description" in meta.twitter ? meta.twitter.description : "");
    assert.equal(events.title, "Events, Party and Crafts · XV-AIsle");
    assert.equal(aisleSeo("home-and-gifts")?.title, "Home and Gift Picks · XV-AIsle");
  });

  it("sets absolute public canonicals", () => {
    assert.equal(canonicalUrl("/"), "https://xvaisle.com/");
    assert.equal(canonicalUrl("/shop"), "https://xvaisle.com/shop");
    assert.equal(canonicalUrl("/aisles/anderson-teak"), "https://xvaisle.com/aisles/anderson-teak");
    assert.equal(canonicalUrl("/aisles/events-party-crafts"), "https://xvaisle.com/aisles/events-party-crafts");
  });

  it("keeps homepage structured data to Organization and WebSite", () => {
    const blocks = homeJsonLd();
    assert.deepEqual(blocks.map((block) => block["@type"]), ["Organization", "WebSite"]);
    assert.equal(JSON.stringify(blocks).includes("SearchAction"), false);
    assert.equal(JSON.stringify(blocks).includes("sameAs"), false);
  });

  it("lists holiday and kitchen items by name and url", () => {
    const holiday = collectionPageJsonLd("holiday");
    const kitchen = collectionPageJsonLd("kitchen");
    assert.equal(holiday["@type"], "CollectionPage");
    assert.equal(kitchen["@type"], "CollectionPage");
    const holidayItems = holiday.mainEntity.itemListElement;
    const kitchenItems = kitchen.mainEntity.itemListElement;
    assert.ok(holidayItems.length > 0);
    assert.ok(kitchenItems.length > 0);
    assert.ok(holidayItems.length > 0);
    for (const item of [...holidayItems, ...kitchenItems]) {
      assert.equal(typeof item.name, "string");
      assert.equal(typeof item.url, "string");
      assert.equal("price" in item, false);
      assert.equal(JSON.stringify(item).toLowerCase().includes("rating"), false);
    }
    const banned = ["fr", "ee"].join("");
    assert.equal(JSON.stringify(holiday).toLowerCase().includes(banned), false);
    assert.equal(JSON.stringify(kitchen).toLowerCase().includes(banned), false);
    assert.equal(JSON.stringify(kitchen).includes("Small wooden spoon"), false);
    assert.equal(JSON.stringify(holiday).includes("Under-bed gift wrap storage bin"), false);
    assert.equal(JSON.stringify(holiday).includes("64-slot ornament storage box"), false);
    assert.equal(JSON.stringify(holiday).includes("Custom photo ceramic ornament"), false);
  });
});

describe("sitemap exclusions and lastmod", () => {
  it("drops sign-in, sign-up and the home-and-gifts query", () => {
    const paths = sitemapPagePaths([{ length: 1 }]);
    for (const excluded of SITEMAP_EXCLUDED) {
      assert.equal(paths.includes(excluded), false, excluded);
      assert.equal(SITEMAP_PATHS.includes(excluded), false, excluded);
    }
    assert.equal(paths.includes("/sign-in"), false);
    assert.equal(paths.includes("/sign-up"), false);
  });

  it("stamps every URL with a W3C date", () => {
    const entry = sitemapEntry("https://xvaisle.com/");
    assert.equal(SITEMAP_LASTMOD, "2026-12-20");
    assert.equal(entry.lastModified, SITEMAP_LASTMOD);
    assert.match(entry.lastModified, /^\d{4}-\d{2}-\d{2}$/);
  });
});

describe("IndexNow key route", () => {
  it("returns nothing when INDEXNOW_KEY is unset", () => {
    assert.equal(indexNowKeyBody("abc12345", ""), "");
    assert.equal(indexNowKeyBody("abc12345", undefined), "");
    assert.equal(indexNowKeyBody("abcdefgh", "abcdefgh"), "abcdefgh");
    assert.equal(indexNowKeyBody("wrongkey", "abcdefgh"), "");
  });

  it("serves the key file from the path when the env key is set", async () => {
    const previous = process.env.INDEXNOW_KEY;
    const { GET } = await import("../app/api/indexnow-key/route");
    try {
      delete process.env.INDEXNOW_KEY;
      const missing = GET(new Request("http://127.0.0.1/abcdefgh.txt"));
      assert.equal(missing.status, 404);
      process.env.INDEXNOW_KEY = "abcdefgh";
      const served = GET(new Request("http://127.0.0.1/abcdefgh.txt"));
      assert.equal(served.status, 200);
      assert.equal(await served.text(), "abcdefgh");
      const wrong = GET(new Request("http://127.0.0.1/otherkey1.txt"));
      assert.equal(wrong.status, 404);
    } finally {
      if (previous === undefined) delete process.env.INDEXNOW_KEY;
      else process.env.INDEXNOW_KEY = previous;
    }
  });
});

describe("shop teak offers", () => {
  it("includes the merchant fields on a live shop SKU and omits offers when the price is hidden", async () => {
    const { productShopperJsonLd } = await import("./shop-prices");
    const { visibleAndersonSkus } = await import("./anderson-teak");
    const sku = visibleAndersonSkus().find((item) => item.sku === "KC-033");
    assert.ok(sku);
    const shown = productShopperJsonLd(
      { name: sku.name, url: "https://xvaisle.com/shop/KC-033", priceCents: sku.mapCents },
      true,
      false,
      sku,
    );
    const offers = shown.offers as {
      url: string;
      price: string;
      availability: string;
      itemCondition: string;
      shippingDetails: { deliveryTime: { handlingTime: { maxValue: number }; transitTime: { minValue: number; maxValue: number } } };
      hasMerchantReturnPolicy: { merchantReturnDays: number; returnFees: string };
    };
    assert.equal(offers.url, "https://xvaisle.com/shop/KC-033");
    assert.equal(offers.price, (sku.mapCents / 100).toFixed(2));
    assert.equal(offers.itemCondition, "https://schema.org/NewCondition");
    assert.equal(offers.shippingDetails.deliveryTime.handlingTime.maxValue, sku.leadBusinessDays);
    assert.equal(offers.shippingDetails.deliveryTime.transitTime.minValue, 3);
    assert.equal(offers.shippingDetails.deliveryTime.transitTime.maxValue, 5);
    assert.equal(offers.hasMerchantReturnPolicy.merchantReturnDays, 14);
    assert.equal(offers.hasMerchantReturnPolicy.returnFees, "https://schema.org/ReturnFeesCustomerResponsibility");
    const hidden = productShopperJsonLd(
      { name: sku.name, url: "https://xvaisle.com/shop/KC-033", priceCents: sku.mapCents },
      false,
      false,
      sku,
    );
    assert.equal("offers" in hidden, false);
    assert.equal(offers.availability, "https://schema.org/OutOfStock");
  });
});

describe("per-SKU offer visibility", () => {
  it("emits offers for a live teak price and omits them when the SKU price is not live", async () => {
    const previous = process.env.SHOW_PRICES;
    delete process.env.SHOW_PRICES;
    const { andersonOfferJsonLd, visibleAndersonSkus } = await import("./anderson-teak");
    const { shopperMaySeePrice } = await import("./server/price-visibility");
    try {
      const live = visibleAndersonSkus().find((item) => item.sku === "KC-033");
      const { ANDERSON_SKUS } = await import("./anderson-teak");
      const hidden = ANDERSON_SKUS.find((item) => item.sku === "SPA-5050");
      assert.ok(live && hidden);
      assert.equal(hidden.visible, false);
      assert.equal(shopperMaySeePrice(live.sku), true);
      assert.equal(shopperMaySeePrice(hidden.sku), false);
      const liveLd = andersonOfferJsonLd(live, "https://xvaisle.com", shopperMaySeePrice(live.sku), false);
      const hiddenLd = andersonOfferJsonLd(hidden, "https://xvaisle.com", shopperMaySeePrice(hidden.sku), false);
      assert.equal((liveLd.offers as { price: string }).price, (live.mapCents / 100).toFixed(2));
      assert.equal("offers" in hiddenLd, false);
      process.env.SHOW_PRICES = "1";
      assert.equal(shopperMaySeePrice(live.sku, true), true);
      assert.equal(shopperMaySeePrice(hidden.sku, true), false);
    } finally {
      if (previous === undefined) delete process.env.SHOW_PRICES;
      else process.env.SHOW_PRICES = previous;
    }
  });
});
