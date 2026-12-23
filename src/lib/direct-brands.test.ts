import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DIRECT_BRANDS,
  directBrandCanonicalPath,
  directBrandCheckoutEligible,
  directBrandProductJsonLd,
  directBrandProductPath,
  directBrandSitemapPaths,
  publishedDirectBrands,
  shopCanonicalPath,
  validateDirectBrandConfig,
  validateDirectBrandRegistry,
  visibleDirectBrandSkusByAisle,
  type DirectBrandConfig,
} from "./direct-brands";

const BANNED = ["fr", "ee"].join("");
const EM_DASH = "\u2014";

function fixtureBrand(overrides: Partial<DirectBrandConfig> = {}): DirectBrandConfig {
  return {
    slug: "northline-goods",
    displayName: "Northline Goods",
    sellerLine: "Sold by XV-AIsle. Ships from Northline Goods.",
    shipsFrom: "Ships from the Northline Goods US warehouse.",
    leadTime: "Leaves the warehouse in 3 business days.",
    returnPolicySummary: "You have 14 days to start a return.",
    prop65Note: null,
    skus: [
      {
        sku: "NL-100",
        name: "Oak serving board",
        hook: "A solid oak board for weeknight meals.",
        priceCents: 4800,
        shippingCents: 0,
        aisles: ["home-and-gifts"],
        image: { src: "/anderson/KC-033-800.webp", alt: "Oak serving board on a kitchen counter" },
        visible: true,
        checkoutEligible: true,
      },
    ],
    ...overrides,
  };
}

describe("direct brand registry", () => {
  it("keeps the live registry empty so unverified brands stay unpublished", () => {
    assert.deepEqual(DIRECT_BRANDS, []);
    assert.deepEqual(publishedDirectBrands(), []);
    assert.deepEqual(directBrandSitemapPaths(), []);
    assert.equal(directBrandCanonicalPath("NL-100"), null);
    assert.equal(directBrandCheckoutEligible("NL-100"), false);
  });

  it("accepts a complete fixture brand and lists it by aisle", () => {
    const brand = fixtureBrand();
    assert.deepEqual(validateDirectBrandConfig(brand), []);
    assert.deepEqual(validateDirectBrandRegistry([brand]), []);
    const gifts = visibleDirectBrandSkusByAisle("home-and-gifts", [brand]);
    assert.equal(gifts.length, 1);
    assert.equal(gifts[0]?.sku.sku, "NL-100");
    assert.equal(visibleDirectBrandSkusByAisle("pets", [brand]).length, 0);
    assert.deepEqual(directBrandSitemapPaths([brand]), ["/aisles/northline-goods", "/aisles/northline-goods/NL-100"]);
    assert.equal(directBrandProductPath("northline-goods", "NL-100"), "/aisles/northline-goods/NL-100");
    assert.equal(shopCanonicalPath("NL-100", null, [brand]), "/aisles/northline-goods/NL-100");
    assert.equal(directBrandCheckoutEligible("NL-100", [brand]), true);
  });

  it("rejects placeholder photos, missing prices, banned words, em dashes, and duplicate SKUs", () => {
    const missingPrice = fixtureBrand({
      skus: [{ ...fixtureBrand().skus[0]!, priceCents: 0 }],
    });
    assert.equal(validateDirectBrandConfig(missingPrice).some((issue) => issue.path.endsWith("priceCents")), true);

    const placeholder = fixtureBrand({
      skus: [{ ...fixtureBrand().skus[0]!, image: { src: "/xv-aisle-mark.svg", alt: "Placeholder mark" } }],
    });
    assert.equal(validateDirectBrandConfig(placeholder).some((issue) => issue.path.endsWith("image")), true);

    const banned = fixtureBrand({
      sellerLine: `Ships ${BANNED} from the warehouse.`,
    });
    assert.equal(validateDirectBrandConfig(banned).some((issue) => issue.message.includes(BANNED)), true);

    const dashed = fixtureBrand({
      leadTime: `Leaves in 3 days ${EM_DASH} then ships.`,
    });
    assert.equal(validateDirectBrandConfig(dashed).some((issue) => issue.message.includes("em dash")), true);

    const twin = fixtureBrand({ slug: "other-goods", displayName: "Other Goods" });
    const duplicates = validateDirectBrandRegistry([fixtureBrand(), twin]);
    assert.equal(duplicates.some((issue) => issue.message.includes("Duplicate SKU NL-100")), true);
    assert.deepEqual(publishedDirectBrands([fixtureBrand(), twin]), []);
  });

  it("builds Product and Offer JSON-LD on the aisle canonical URL", () => {
    const brand = fixtureBrand();
    const sku = brand.skus[0]!;
    const hidden = directBrandProductJsonLd(brand, sku, "https://xvaisle.com", false, true);
    assert.equal("offers" in hidden, false);
    const shown = directBrandProductJsonLd(brand, sku, "https://xvaisle.com", true, true);
    const offers = shown.offers as { url: string; price: string };
    assert.equal(shown.url, "https://xvaisle.com/aisles/northline-goods/NL-100");
    assert.equal(offers.url, "https://xvaisle.com/aisles/northline-goods/NL-100");
    assert.equal(offers.price, "48.00");
    assert.equal(JSON.stringify(shown).toLowerCase().includes(BANNED), false);
    assert.equal(JSON.stringify(shown).includes(EM_DASH), false);
  });
});
