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
      shippingDetails: { shippingRate: { value: string; currency: string }; shippingDestination: { addressCountry: string; addressRegion: string[] } };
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
    assert.equal(offers.hasMerchantReturnPolicy.returnFees, "https://schema.org/ReturnShippingFees");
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
    const holiday = aisleSeo("holiday");
    assert.ok(holiday);
    const meta = describedMetadata(holiday.description, holiday.title, canonicalUrl("/aisles/holiday"));
    assert.equal(meta.description, meta.openGraph && "description" in meta.openGraph ? meta.openGraph.description : "");
    assert.equal(meta.description, meta.twitter && "description" in meta.twitter ? meta.twitter.description : "");
    assert.equal(holiday.title, "Holiday Dinnerware and Gift Wrap Storage · XV-AIsle");
    assert.equal(aisleSeo("kitchen")?.title, "Cast Iron, Prep Tools and Kitchen Storage · XV-AIsle");
  });

  it("sets absolute public canonicals", () => {
    assert.equal(canonicalUrl("/"), "https://xvaisle.com/");
    assert.equal(canonicalUrl("/shop"), "https://xvaisle.com/shop");
    assert.equal(canonicalUrl("/aisles/anderson-teak"), "https://xvaisle.com/aisles/anderson-teak");
    assert.equal(canonicalUrl("/aisles/holiday"), "https://xvaisle.com/aisles/holiday");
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
    assert.ok(kitchenItems.length > holidayItems.length);
    for (const item of [...holidayItems, ...kitchenItems]) {
      assert.equal(typeof item.name, "string");
      assert.equal(typeof item.url, "string");
      assert.equal("price" in item, false);
      assert.equal(JSON.stringify(item).toLowerCase().includes("rating"), false);
    }
    const banned = ["fr", "ee"].join("");
    assert.equal(JSON.stringify(holiday).toLowerCase().includes(banned), false);
    assert.equal(JSON.stringify(kitchen).toLowerCase().includes(banned), false);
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
});
