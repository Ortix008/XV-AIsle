import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ShopScreen } from "../app/shop/page";
import AislePage from "../app/aisles/[slug]/page";
import { AmericanDogProduct } from "../components/american-dog-product";
import { AndersonProduct } from "../components/anderson-product";
import { ElaverixProduct } from "../components/elaverix-product";
import { TeakCheckout } from "../components/teak-checkout";
import { americanDogBySku } from "./american-dog";
import { andersonBySku } from "./anderson-teak";
import { agentCatalogDocument, agentCatalogItems, catalogItemBySku } from "./agent-catalog";
import { checkoutFingerprint } from "./checkout-reuse";
import {
  ELAVERIX_DELIVERY_ESTIMATE,
  ELAVERIX_LEAD_RUSH_LINE,
  ELAVERIX_PERSONALIZATION_ERROR,
  ELAVERIX_PERSONALIZATION_REMINDER,
  elaverixReturnsShopperLine,
  elaverixReturnsText,
  elaverixRushShipLine,
  ELAVERIX_RUSH_CENTS,
  ELAVERIX_RUSH_LABEL,
  ELAVERIX_RUSH_SETTING,
  ELAVERIX_SHIPPING_LINE,
  ELAVERIX_SKUS,
  elaverixBySku,
  elaverixCents,
  elaverixLeadLine,
  elaverixNeedsPersonalization,
  elaverixPersonalizationIssue,
  elaverixProductPath,
  elaverixPublicBlob,
  elaverixRushEligible,
  elaverixSpecsForDisplay,
  normalizeElaverixPersonalization,
  visibleElaverixSkus,
} from "./elaverix";
import { ELAVERIX_SKU_IDS } from "./elaverix-ids";
import { orderChargeCents } from "./order-total";
import { pricedOwnStoreCents } from "./priced-own-store";

process.env.DATABASE_PATH = join(mkdtempSync(join(tmpdir(), "xvaisle-elaverix-")), "store.sqlite");

const BANNED = ["fr", "ee"].join("");
const EM_DASH = "\u2014";
const EN_DASH = "\u2013";
const LEAD_SPEC =
  "Lead time & rush: Made to order in 5 to 7 business days; optional rush (+$25.99): made in 3 business days, plus shipping time.";
const LEAD_SPEC_NO_RUSH = "Lead time: Made to order in 5 to 7 business days.";
const PUMPKIN_CARE_SPEC =
  "Care, lead time & rush: Keep dry and away from direct moisture. Made to order in 5 to 7 business days; optional rush (+$25.99): made in 3 business days, plus shipping time.";
const PUMPKIN_CARE_SPEC_NO_RUSH =
  "Care & lead time: Keep dry and away from direct moisture. Made to order in 5 to 7 business days.";
const ASSAY_TIMING =
  "Made to order in 5 to 7 business days; carrier transit days: Unknown. Shipping is included in the price.";
const ASSAY_SKIP_CAKE =
  "You need a returnable item for change of mind or last-minute delivery. Personalized to order, decorative only, and non-returnable unless damaged or wrong.";
const ASSAY_SKIP_PUMPKIN =
  "You want a child's name added (this topper personalizes age only), need change-of-mind returns, or need last-minute delivery.";

const EXPECTED = [
  ["EL-HC-CAKE", 3899, "One Happy Camper Personalized 3D Shaker Cake Topper", "Happy Camper 3D Cake Topper", "name_age"],
  ["EL-HC-CUP", 3199, "One Happy Camper Woodland Cupcake Toppers, Set of 14", "Happy Camper Cupcake Set (14)", "none"],
  ["EL-HC-GABLE", 4399, "One Happy Camper Personalized Gable Favor Boxes, Set of 6", "Happy Camper Favor Boxes (6)", "name_age"],
  ["EL-HC-BUNDLE", 7999, "One Happy Camper Personalized Party Bundle", "Happy Camper Party Bundle", "name_age"],
  ["EL-LP-CAKE", 3099, "Our Little Pumpkin Personalized Age Cake Topper, Blush & Gold", "Little Pumpkin Cake Topper", "age"],
  ["EL-LD-GIRL", 3899, "One Lucky Duck Personalized Shaker Cake Topper, Pink & Purple", "Lucky Duck Cake Topper, Pink", "name_age"],
  ["EL-LD-BOY", 3899, "One Lucky Duck Personalized Shaker Cake Topper, Blue & Yellow", "Lucky Duck Cake Topper, Blue", "name_age"],
] as const;

function wholeWord(text: string, word: string) {
  return new RegExp(`(?:^|[^A-Za-z0-9])${word}(?:$|[^A-Za-z0-9])`, "i").test(text);
}

function restore(name: string, previous: string | undefined) {
  if (previous === undefined) delete process.env[name];
  else process.env[name] = previous;
}

function htmlHas(html: string, text: string) {
  const escaped = text.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("'", "&#x27;");
  return html.includes(text) || html.includes(escaped);
}

function assertCleanCopy(label: string, blob: string) {
  assert.equal(wholeWord(blob, BANNED), false, `${label} has banned whole word`);
  assert.equal(blob.includes(EM_DASH), false, `${label} has em dash`);
  assert.equal(blob.includes(EN_DASH), false, `${label} has en dash`);
  assert.equal(/\bbanquet\b/i.test(blob), false, `${label} has banquet`);
  assert.equal(/\bbest\b/i.test(blob), false, `${label} has best`);
  assert.equal(/\bstar\b/i.test(blob), false, `${label} has star`);
  assert.equal(/\b30-day\b/i.test(blob), false, `${label} has 30-day`);
  assert.equal(/\bin the US\b/i.test(blob), false, `${label} has origin claim`);
}

describe("Elaverix catalog", () => {
  it("keeps the seven approved SKUs, prices, and copy guardrails", () => {
    assert.equal(visibleElaverixSkus().length, 7);
    assert.equal(ELAVERIX_SKUS.length, 7);
    assert.deepEqual([...ELAVERIX_SKU_IDS], EXPECTED.map(([sku]) => sku));
    assert.equal(elaverixBySku("EL-XM-ROCK"), undefined);
    assert.equal(elaverixBySku("EL-XM-NUT"), undefined);
    assert.equal(elaverixBySku("EL-LP-INVITE"), undefined);
    for (const [sku, cents, name, shortTitle, personalization] of EXPECTED) {
      const row = elaverixBySku(sku);
      assert.ok(row, sku);
      assert.equal(row.priceCents, cents);
      assert.equal(elaverixCents(sku), cents);
      assert.equal(pricedOwnStoreCents(sku), cents);
      assert.equal(row.name, name);
      assert.equal(row.shortTitle, shortTitle);
      assert.equal(row.shippingCents, 0);
      assert.equal(row.personalization, personalization);
      assert.equal(elaverixNeedsPersonalization(sku), personalization !== "none");
      assert.equal(elaverixRushEligible(sku), true);
      assert.equal(elaverixProductPath(sku), `/shop/${sku}`);
      const blob = [
        elaverixPublicBlob(row),
        ELAVERIX_SHIPPING_LINE,
        ELAVERIX_DELIVERY_ESTIMATE,
        ELAVERIX_LEAD_RUSH_LINE,
        elaverixReturnsShopperLine(sku),
        ELAVERIX_RUSH_LABEL,
        ELAVERIX_PERSONALIZATION_REMINDER,
        ELAVERIX_PERSONALIZATION_ERROR,
      ].join("\n");
      assertCleanCopy(sku, blob);
      assert.equal(blob.includes("Shipping is included in the price."), true, sku);
      assert.equal(blob.includes("$25.99"), true, sku);
      assert.equal(blob.includes("5 to 7 business days"), true, sku);
      assert.equal(blob.includes("24 hours"), true, sku);
      assert.equal(blob.includes("low season"), false, sku);
      assert.equal(elaverixReturnsText(sku).startsWith("Damaged or wrong items only."), true, sku);
    }
    assert.equal(elaverixNeedsPersonalization("EL-HC-CUP"), false);
    assert.equal(elaverixNeedsPersonalization("KC-033"), false);
    assert.equal(elaverixNeedsPersonalization("AD-CP36"), false);
    assert.equal(elaverixRushEligible("KC-033"), false);
    assert.equal(elaverixRushEligible("AD-CP36"), false);
  });

  it("ships seven 1000x1000 webp files under 80 KB", () => {
    for (const sku of visibleElaverixSkus()) {
      const path = join(process.cwd(), "public", sku.image.src.slice(1));
      assert.equal(existsSync(path), true, path);
      const size = statSync(path).size;
      assert.equal(size > 20 * 1024 && size <= 80 * 1024, true, `${path} ${size}`);
      assert.equal(sku.image.width, 1000);
      assert.equal(sku.image.height, 1000);
      assert.equal(sku.image.alt, sku.name);
    }
  });
});

describe("Elaverix personalization, rush, and charge totals", () => {
  it("normalizes and rejects personalization the same way checkout does", () => {
    assert.equal(normalizeElaverixPersonalization("  Leo,   1  "), "Leo, 1");
    assert.equal(normalizeElaverixPersonalization("Leo,\n1"), "Leo,1");
    assert.equal(elaverixPersonalizationIssue("", true), ELAVERIX_PERSONALIZATION_ERROR);
    assert.equal(elaverixPersonalizationIssue("   ", true), ELAVERIX_PERSONALIZATION_ERROR);
    assert.equal(elaverixPersonalizationIssue("Leo, 1", true), null);
    assert.equal(elaverixPersonalizationIssue("A".repeat(31), true), ELAVERIX_PERSONALIZATION_ERROR);
    assert.equal(elaverixPersonalizationIssue("see http://x", true), ELAVERIX_PERSONALIZATION_ERROR);
    assert.equal(elaverixPersonalizationIssue("www.example", true), ELAVERIX_PERSONALIZATION_ERROR);
    assert.equal(elaverixPersonalizationIssue("leo@party", true), ELAVERIX_PERSONALIZATION_ERROR);
    assert.equal(elaverixPersonalizationIssue("Leo 🎂", true), ELAVERIX_PERSONALIZATION_ERROR);
    assert.equal(elaverixPersonalizationIssue("", false), null);
    assert.equal(elaverixPersonalizationIssue("ignored", false), null);
  });

  it("adds rush cents once and fingerprints personalization plus rush", () => {
    assert.equal(ELAVERIX_RUSH_CENTS, 2599);
    assert.equal(orderChargeCents(3899, 0, 0), 3899);
    assert.equal(orderChargeCents(3899, 200, 2599), 6698);
    assert.equal(orderChargeCents(3899, null), 3899);
    const base = {
      qty: 1,
      name: "Test Buyer",
      line1: "100 Example Street",
      city: "Denver",
      region: "CO",
      postal: "80202",
      country: "US",
    };
    const plain = checkoutFingerprint(base);
    const named = checkoutFingerprint({ ...base, personalization: "Leo, 1", rush: false });
    const rushed = checkoutFingerprint({ ...base, personalization: "Leo, 1", rush: true });
    assert.notEqual(plain, named);
    assert.notEqual(named, rushed);
    assert.equal(named, checkoutFingerprint({ ...base, personalization: "Leo, 1", rush: false }));
  });
});

describe("Elaverix shop surfaces", () => {
  it("lists all seven SKUs on the shop index and Events aisle", async () => {
    const previous = process.env.SHOW_PRICES;
    delete process.env.SHOW_PRICES;
    try {
      const shop = renderToStaticMarkup(createElement(ShopScreen, { slug: "", listings: [] }));
      const eventsShop = renderToStaticMarkup(
        createElement(ShopScreen, { slug: "events-party-crafts", listings: [] }),
      );
      const eventsAisle = renderToStaticMarkup(
        await AislePage({ params: Promise.resolve({ slug: "events-party-crafts" }) }),
      );
      assert.equal(eventsAisle.includes("Ready for hosting, parties, and handmade gifts."), true);
      for (const sku of visibleElaverixSkus()) {
        assert.equal(shop.includes(`/shop/${sku.sku}`), true, sku.sku);
        assert.equal(eventsShop.includes(`/shop/${sku.sku}`), true, sku.sku);
        assert.equal(eventsAisle.includes(`/shop/${sku.sku}`), true, sku.sku);
        assert.equal(htmlHas(shop, sku.shortTitle), true, sku.sku);
        assert.equal(shop.includes(sku.image.src), true, sku.sku);
      }
      assert.equal(shop.includes("Shipping included"), true);
      assertCleanCopy("events aisle", eventsAisle);
    } finally {
      restore("SHOW_PRICES", previous);
    }
  });

  it("shows personalization and rush only on flagged Elaverix SKUs", () => {
    const previousCheckout = process.env.CHECKOUT_OPEN;
    const previousPrices = process.env.SHOW_PRICES;
    const previousKey = process.env.STRIPE_SECRET_KEY;
    const previousSupport = process.env.SUPPORT_EMAIL;
    process.env.CHECKOUT_OPEN = "1";
    process.env.SHOW_PRICES = "1";
    process.env.STRIPE_SECRET_KEY = "sk_test_elaverix";
    process.env.SUPPORT_EMAIL = "support@example.test";
    try {
      const cake = elaverixBySku("EL-HC-CAKE");
      const cup = elaverixBySku("EL-HC-CUP");
      const pumpkin = elaverixBySku("EL-LP-CAKE");
      const dog = americanDogBySku("AD-CP36");
      const teak = andersonBySku("KC-033");
      assert.ok(cake && cup && pumpkin && dog && teak);
      const cakeHtml = renderToStaticMarkup(createElement(ElaverixProduct, { sku: cake, origin: "http://127.0.0.1" }));
      const cupHtml = renderToStaticMarkup(createElement(ElaverixProduct, { sku: cup, origin: "http://127.0.0.1" }));
      const pumpkinHtml = renderToStaticMarkup(
        createElement(ElaverixProduct, { sku: pumpkin, origin: "http://127.0.0.1" }),
      );
      const dogHtml = renderToStaticMarkup(createElement(AmericanDogProduct, { sku: dog, origin: "http://127.0.0.1" }));
      const teakHtml = renderToStaticMarkup(createElement(AndersonProduct, { sku: teak, origin: "http://127.0.0.1" }));
      assert.equal(htmlHas(cakeHtml, cake.name), true);
      assert.equal(cakeHtml.includes("$38.99"), true);
      assert.equal(cakeHtml.includes("Name and age"), true);
      assert.equal(cakeHtml.includes(ELAVERIX_RUSH_LABEL), true);
      assert.equal(cakeHtml.includes(ELAVERIX_PERSONALIZATION_REMINDER), true);
      assert.equal(cakeHtml.includes("24 hours"), true);
      assert.equal(cupHtml.includes("Name and age"), false);
      assert.equal(cupHtml.includes(">Age<"), false);
      assert.equal(cupHtml.includes(ELAVERIX_RUSH_LABEL), true);
      assert.equal(pumpkinHtml.includes(">Age<") || pumpkinHtml.includes("Age"), true);
      assert.equal(pumpkinHtml.includes("Name and age"), false);
      assert.equal(dogHtml.includes("Name and age"), false);
      assert.equal(dogHtml.includes(ELAVERIX_RUSH_LABEL), false);
      assert.equal(teakHtml.includes("Name and age"), false);
      assert.equal(teakHtml.includes(ELAVERIX_RUSH_LABEL), false);
      assert.equal(htmlHas(cakeHtml, ELAVERIX_LEAD_RUSH_LINE), true);
      assert.equal(htmlHas(cakeHtml, LEAD_SPEC), true);
      assert.equal(htmlHas(pumpkinHtml, PUMPKIN_CARE_SPEC), true);
      const closedRush = renderToStaticMarkup(
        createElement(TeakCheckout, {
          productId: "EL-HC-CAKE",
          closed: false,
          closedLine: "closed",
          supportEmail: "support@example.test",
        }),
      );
      assert.equal(closedRush.includes("Name and age"), false);
      assert.equal(closedRush.includes(ELAVERIX_RUSH_LABEL), false);
      assertCleanCopy("cake page", cakeHtml);
    } finally {
      restore("CHECKOUT_OPEN", previousCheckout);
      restore("SHOW_PRICES", previousPrices);
      restore("STRIPE_SECRET_KEY", previousKey);
      restore("SUPPORT_EMAIL", previousSupport);
    }
  });

  it("hides Elaverix rush wording on all seven products when the setting is off", async () => {
    const previousCheckout = process.env.CHECKOUT_OPEN;
    const previousPrices = process.env.SHOW_PRICES;
    const previousKey = process.env.STRIPE_SECRET_KEY;
    const previousSupport = process.env.SUPPORT_EMAIL;
    process.env.CHECKOUT_OPEN = "1";
    process.env.SHOW_PRICES = "1";
    process.env.STRIPE_SECRET_KEY = "sk_test_elaverix_rush_off";
    process.env.SUPPORT_EMAIL = "support@example.test";
    const { getDb } = await import("./server/db");
    const db = getDb();
    const setRush = (value: string) => {
      db.prepare("UPDATE settings SET value = ? WHERE key = ?").run(value, ELAVERIX_RUSH_SETTING);
    };
    try {
      assert.equal(elaverixLeadLine(true), ELAVERIX_LEAD_RUSH_LINE);
      assert.equal(elaverixLeadLine(false), ELAVERIX_DELIVERY_ESTIMATE);
      for (const sku of visibleElaverixSkus()) {
        assert.deepEqual([...elaverixSpecsForDisplay(sku.specs, true)], [...sku.specs], sku.sku);
        const shortened = elaverixSpecsForDisplay(sku.specs, false);
        assert.equal(shortened.includes(LEAD_SPEC), false, sku.sku);
        assert.equal(shortened.includes(PUMPKIN_CARE_SPEC), false, sku.sku);
        if (sku.sku === "EL-LP-CAKE") assert.equal(shortened.includes(PUMPKIN_CARE_SPEC_NO_RUSH), true, sku.sku);
        else assert.equal(shortened.includes(LEAD_SPEC_NO_RUSH), true, sku.sku);
      }

      setRush("0");
      for (const sku of visibleElaverixSkus()) {
        const html = renderToStaticMarkup(createElement(ElaverixProduct, { sku, origin: "http://127.0.0.1" }));
        assert.equal(/\brush\b/i.test(html), false, `${sku.sku} still mentions rush`);
        assert.equal(html.includes("$25.99"), false, `${sku.sku} still shows the rush price`);
        assert.equal(html.includes("Need it sooner?"), false, sku.sku);
        assert.equal(htmlHas(html, ELAVERIX_LEAD_RUSH_LINE), false, sku.sku);
        assert.equal(htmlHas(html, LEAD_SPEC), false, sku.sku);
        assert.equal(htmlHas(html, PUMPKIN_CARE_SPEC), false, sku.sku);
        assert.equal(htmlHas(html, ELAVERIX_RUSH_LABEL), false, sku.sku);
        assert.equal(htmlHas(html, ELAVERIX_DELIVERY_ESTIMATE), true, sku.sku);
        assert.equal(htmlHas(html, ASSAY_TIMING), true, sku.sku);
        assert.equal(htmlHas(html, elaverixReturnsText(sku.sku)), true, sku.sku);
        if (sku.sku === "EL-LP-CAKE") {
          assert.equal(htmlHas(html, PUMPKIN_CARE_SPEC_NO_RUSH), true, sku.sku);
          assert.equal(htmlHas(html, ASSAY_SKIP_PUMPKIN), true, sku.sku);
        } else {
          assert.equal(htmlHas(html, LEAD_SPEC_NO_RUSH), true, sku.sku);
        }
        if (sku.sku === "EL-HC-CAKE" || sku.sku === "EL-LD-GIRL" || sku.sku === "EL-LD-BOY") {
          assert.equal(htmlHas(html, ASSAY_SKIP_CAKE), true, sku.sku);
        }
        assertCleanCopy(`${sku.sku} rush off`, html);
      }

      setRush("1");
      for (const sku of visibleElaverixSkus()) {
        const html = renderToStaticMarkup(createElement(ElaverixProduct, { sku, origin: "http://127.0.0.1" }));
        assert.equal(htmlHas(html, ELAVERIX_LEAD_RUSH_LINE), true, sku.sku);
        assert.equal(htmlHas(html, ELAVERIX_RUSH_LABEL), true, sku.sku);
        if (sku.sku === "EL-LP-CAKE") assert.equal(htmlHas(html, PUMPKIN_CARE_SPEC), true, sku.sku);
        else assert.equal(htmlHas(html, LEAD_SPEC), true, sku.sku);
        assert.equal(html.includes("Optional rush (+$25.99): made in 3 business days, plus shipping time."), true, sku.sku);
        assert.equal(htmlHas(html, `${ASSAY_TIMING} Optional rush (+$25.99): made in 3 business days, plus shipping time.`), true, sku.sku);
      }
    } finally {
      setRush("1");
      restore("CHECKOUT_OPEN", previousCheckout);
      restore("SHOW_PRICES", previousPrices);
      restore("STRIPE_SECRET_KEY", previousKey);
      restore("SUPPORT_EMAIL", previousSupport);
    }
  });
});

describe("Elaverix catalog.json and checkout", () => {
  it("publishes InStock Elaverix rows when checkout is open", async () => {
    const previousCheckout = process.env.CHECKOUT_OPEN;
    const previousKey = process.env.STRIPE_SECRET_KEY;
    process.env.CHECKOUT_OPEN = "1";
    process.env.STRIPE_SECRET_KEY = "sk_test_elaverix_catalog";
    try {
      const { GET } = await import("../app/catalog.json/route");
      const doc = (await (await GET()).json()) as {
        items: { sku: string; availability: string; price: number; url: string; brand: string }[];
      };
      assert.equal(doc.items.length, 23);
      for (const sku of visibleElaverixSkus()) {
        const item = catalogItemBySku(sku.sku);
        assert.ok(item, sku.sku);
        assert.equal(item.availability, "InStock");
        assert.equal(item.priceCents, sku.priceCents);
        assert.equal(item.brand, "Elaverix Party Studio");
        assert.equal(item.returns.window_days, 1);
        assert.deepEqual(item.handling_days, [5, 7]);
        assert.equal(item.price_checked_on, "2026-12-30");
        assert.equal(item.returns.method, "photo by email, nothing to send back");
        assert.equal(item.returns.refund, "replacement, or a full refund if a replacement won't arrive in time");
        assert.equal(item.returns.condition, elaverixReturnsText(sku.sku));
        assert.equal(item.ships_from.verified_on, "2026-12-23");
        const row = doc.items.find((entry) => entry.sku === sku.sku);
        assert.equal(row?.availability, "InStock");
        assert.equal(row?.price, sku.priceCents / 100);
      }
      assert.equal(agentCatalogItems().filter((item) => item.sku.startsWith("EL-")).length, 7);
      assert.equal(agentCatalogDocument().items.length, 23);
    } finally {
      restore("CHECKOUT_OPEN", previousCheckout);
      restore("STRIPE_SECRET_KEY", previousKey);
    }
  });

  it("seeds single listings, stores personalization and rush, and rejects missing wording", async () => {
    const previousCheckout = process.env.CHECKOUT_OPEN;
    const previousPrices = process.env.SHOW_PRICES;
    const previousStripe = process.env.STRIPE_SECRET_KEY;
    process.env.CHECKOUT_OPEN = "1";
    delete process.env.SHOW_PRICES;
    process.env.STRIPE_SECRET_KEY = "sk_test_elaverix_cart";
    try {
      const { getDb } = await import("./server/db");
      const { getListing, createPendingOrder } = await import("./server/store");
      const { elaverixRushEnabled } = await import("./server/elaverix-shelf");
      getDb();
      const bundle = getListing("EL-HC-BUNDLE");
      assert.ok(bundle);
      assert.equal(bundle.published, true);
      assert.equal(bundle.priceCents, 7999);
      assert.equal(bundle.aisle, "events-party-crafts");
      const kind = getDb().prepare("SELECT kind FROM listings WHERE product_id = ?").get("EL-HC-BUNDLE") as {
        kind: string;
      };
      assert.equal(kind.kind, "single");
      assert.equal(elaverixRushEnabled(getDb()), true);
      const created = createPendingOrder({
        productId: "EL-HC-CAKE",
        qty: 1,
        personalization: "Leo, 1",
        rush: true,
        rushCents: 2599,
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
        assert.equal(created.order.amountCents, 3899);
        assert.equal(created.order.personalization, "Leo, 1");
        assert.equal(created.order.rush, true);
        assert.equal(created.order.rushCents, 2599);
        assert.equal(orderChargeCents(created.order.amountCents, created.order.taxCents, created.order.rushCents), 6498);
      }
      const { POST } = await import("../app/api/store/checkout/route");
      const missing = await POST(
        new Request("http://127.0.0.1/api/store/checkout", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            productId: "EL-HC-CAKE",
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
      assert.equal(missing.status, 400);
      const missingBody = (await missing.json()) as { error?: string };
      assert.equal(missingBody.error, ELAVERIX_PERSONALIZATION_ERROR);
      const { buildStoreCheckoutBody } = await import("./server/stripe");
      const { body } = buildStoreCheckoutBody({
        kind: "order",
        accountId: "acct",
        orderId: "ord-elaverix",
        name: "One Happy Camper Personalized 3D Shaker Cake Topper",
        amountCents: 3899,
        quantity: 1,
        successPath: "/shop/return",
        cancelPath: "/shop/EL-HC-CAKE",
        rushLine: { name: "Rush order", amountCents: 2599 },
        taxLine: { name: "Florida sales tax", amountCents: 200 },
        personalization: "Leo, 1",
        rush: true,
        seller: "elaverix",
      });
      assert.equal(body.get("line_items[1][price_data][product_data][name]"), "Rush order");
      assert.equal(body.get("line_items[1][price_data][unit_amount]"), "2599");
      assert.equal(body.get("line_items[2][price_data][unit_amount]"), "200");
      assert.equal(body.get("metadata[personalization]"), "Leo, 1");
      assert.equal(body.get("metadata[rush]"), "1");
      assert.equal(body.get("metadata[seller]"), "elaverix");
    } finally {
      restore("CHECKOUT_OPEN", previousCheckout);
      restore("SHOW_PRICES", previousPrices);
      restore("STRIPE_SECRET_KEY", previousStripe);
    }
  });

  it("uses per-SKU returns text and 3-day rush ship lines", () => {
    assert.equal(
      elaverixReturnsText("EL-HC-CAKE"),
      "Damaged or wrong items only. Send a photo within 24 hours of delivery confirmation and nothing needs to be mailed back. If we get the name or age wrong, we'll send a corrected piece to swap on. A damaged topper is replaced. If a replacement won't arrive in time, we'll refund you in full.",
    );
    assert.equal(elaverixReturnsText("EL-LD-GIRL"), elaverixReturnsText("EL-HC-CAKE"));
    assert.equal(elaverixReturnsText("EL-LD-BOY"), elaverixReturnsText("EL-HC-CAKE"));
    assert.equal(elaverixReturnsText("EL-HC-BUNDLE"), elaverixReturnsText("EL-HC-CAKE"));
    assert.equal(
      elaverixReturnsText("EL-LP-CAKE"),
      "Damaged or wrong items only. Send a photo within 24 hours of delivery confirmation and nothing needs to be mailed back. If we get the age wrong, we'll send a corrected piece to swap on. A damaged topper is replaced. If a replacement won't arrive in time, we'll refund you in full.",
    );
    assert.equal(
      elaverixReturnsText("EL-HC-CUP"),
      "Damaged or wrong items only. Send a photo within 24 hours of delivery confirmation and nothing needs to be mailed back. A damaged or wrong item is replaced. If a replacement won't arrive in time, we'll refund you in full.",
    );
    assert.equal(elaverixReturnsText("EL-HC-GABLE"), elaverixReturnsText("EL-HC-CUP"));
    assert.equal(
      elaverixReturnsShopperLine("EL-HC-CAKE"),
      `${elaverixReturnsText("EL-HC-CAKE")} Email {SUPPORT_EMAIL} with your order number.`,
    );
    const paidAt = Date.UTC(2026, 11, 29, 17);
    assert.equal(
      elaverixRushShipLine(paidAt),
      "Rush order ships by January 1, 2027. Delivery takes additional shipping time. Tracking emailed when it ships.",
    );
  });

  it("uses 3 business days for rush delay flags and delay mail", async () => {
    const previousCheckout = process.env.CHECKOUT_OPEN;
    const previousStripe = process.env.STRIPE_SECRET_KEY;
    process.env.CHECKOUT_OPEN = "1";
    process.env.STRIPE_SECRET_KEY = "sk_test_elaverix_delay";
    try {
      const { getDb } = await import("./server/db");
      const { createPendingOrder, getOrder } = await import("./server/store");
      const { flagShippingDelays, notifyUnshippedDelays } = await import("./server/order-routing");
      const { startMailCapture, stopMailCapture } = await import("./server/mail");
      getDb();
      const ship = {
        name: "Test Buyer",
        email: "buyer@example.com",
        line1: "100 Example Street",
        city: "Denver",
        region: "CO",
        postal: "80202",
        country: "US",
      };
      const rushPending = createPendingOrder({
        productId: "EL-HC-CAKE",
        qty: 1,
        personalization: "Leo, 1",
        rush: true,
        rushCents: 2599,
        ship,
      });
      const plainPending = createPendingOrder({
        productId: "EL-HC-CUP",
        qty: 1,
        rush: false,
        ship,
      });
      assert.equal("error" in rushPending, false);
      assert.equal("error" in plainPending, false);
      if ("error" in rushPending || "error" in plainPending) return;
      const monday = Date.UTC(2026, 9, 5, 15, 0, 0);
      getDb()
        .prepare("UPDATE orders SET status = 'needs_placing', paid_at = ?, rush = 1 WHERE id = ?")
        .run(monday, rushPending.order.id);
      getDb()
        .prepare("UPDATE orders SET status = 'needs_placing', paid_at = ?, rush = 0 WHERE id = ?")
        .run(monday, plainPending.order.id);
      flagShippingDelays(Date.UTC(2026, 9, 8, 12));
      assert.equal(getOrder(rushPending.order.id)?.delayFlaggedAt == null, true);
      flagShippingDelays(Date.UTC(2026, 9, 9, 4));
      assert.equal(getOrder(rushPending.order.id)?.delayFlaggedAt != null, true);
      assert.equal(getOrder(plainPending.order.id)?.delayFlaggedAt == null, true);
      const captured = startMailCapture();
      const early = await notifyUnshippedDelays(Date.UTC(2026, 9, 8, 12), new Set());
      assert.equal(early.noticed, 0);
      const due = await notifyUnshippedDelays(Date.UTC(2026, 9, 9, 4), new Set());
      assert.equal(due.noticed, 1);
      const mail = captured.find((message) => message.subject.startsWith("An update on your order"));
      assert.equal(mail?.text.includes("it's been 3 business days"), true);
      stopMailCapture();
    } finally {
      restore("CHECKOUT_OPEN", previousCheckout);
      restore("STRIPE_SECRET_KEY", previousStripe);
    }
  });

  it("syncs a stale listing price and leaves an existing order amount alone", async () => {
    const previousCheckout = process.env.CHECKOUT_OPEN;
    const previousStripe = process.env.STRIPE_SECRET_KEY;
    process.env.CHECKOUT_OPEN = "1";
    process.env.STRIPE_SECRET_KEY = "sk_test_elaverix_price_sync";
    try {
      const dbSource = readFileSync(join(process.cwd(), "src/lib/server/db.ts"), "utf8");
      assert.equal(dbSource.includes("ensureElaverixListings(next);"), true);
      const { getDb } = await import("./server/db");
      const { createPendingOrder, getListing, getOrder } = await import("./server/store");
      const { ensureElaverixListings } = await import("./server/elaverix-shelf");
      const { assayPriceDrifted } = await import("./assay-live");
      const { orderSummary } = await import("./server/order-summary");
      const { adminRefundQuote } = await import("./server/order-view");
      getDb();
      const created = createPendingOrder({
        productId: "EL-HC-CAKE",
        qty: 1,
        personalization: "Leo, 1",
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
      if ("error" in created) return;
      const storedAmount = created.order.amountCents;
      assert.equal(storedAmount, 3899);
      getDb().prepare("UPDATE listings SET price_cents = 1 WHERE product_id = ?").run("EL-HC-CAKE");
      assert.equal(getListing("EL-HC-CAKE")?.priceCents, 1);
      ensureElaverixListings(getDb());
      assert.equal(getListing("EL-HC-CAKE")?.priceCents, 3899);
      const kept = getOrder(created.order.id);
      assert.equal(kept?.amountCents, storedAmount);
      assert.equal(orderSummary(kept!).amountCents, storedAmount);
      getDb().prepare("UPDATE orders SET delivered_at = ? WHERE id = ?").run(Date.now(), created.order.id);
      const delivered = getOrder(created.order.id);
      assert.equal(adminRefundQuote(delivered!, Date.now())?.itemCents, storedAmount);
      for (const sku of visibleElaverixSkus()) {
        assert.equal(assayPriceDrifted(sku.sku), false, sku.sku);
        assert.equal(getListing(sku.sku)?.priceCents, sku.priceCents, sku.sku);
      }
    } finally {
      restore("CHECKOUT_OPEN", previousCheckout);
      restore("STRIPE_SECRET_KEY", previousStripe);
    }
  });
});
