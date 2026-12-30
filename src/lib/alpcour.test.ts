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
import { AlpcourProduct } from "../components/alpcour-product";
import { ShopGrid, type ShopCard } from "../components/shop-grid";
import { VerifiedFacts } from "../components/verified-facts";
import { homeFeaturedListings } from "./home-featured";
import { alpcourCardTitle } from "./alpcour-ids";
import {
  ALPCOUR_DESTINATION_ERROR,
  ALPCOUR_PO_BOX_ERROR,
  ALPCOUR_PHONE_ERROR,
  ALPCOUR_RETURNS_FACT,
  ALPCOUR_RETURNS_LINE,
  ALPCOUR_SHIPPING_LINE,
  ALPCOUR_SKUS,
  ALPCOUR_TIMING_LINE,
  alpcourBySku,
  alpcourCents,
  alpcourDestinationIssue,
  alpcourPhoneIssue,
  alpcourProductPath,
  alpcourPublicBlob,
  alpcourSitemapPaths,
  normalizeUsPhone,
  visibleAlpcourSkus,
} from "./alpcour";
import { agentCatalogDocument, agentCatalogItems, catalogItemBySku, catalogProductJsonLd } from "./agent-catalog";
import { pricedOwnStoreCents } from "./priced-own-store";
import { assayRecordBySku } from "./assay-records";
import { signedAssayDocument } from "./assay-live";
import { DEFAULT_VENDOR_ROUTES, matchVendor } from "./vendor-routing";
import { parseTeamOrderSheet, renderTeamOrderSheet } from "./vendor-order-mail";
import { checkoutFingerprint } from "./checkout-reuse";
import { buyerOrder } from "./server/order-view";
import { TEAK_EXCLUDED_ADDRESS, teakDestinationMessage, teakStreetLineRefused } from "./teak-shopper-lines";

process.env.DATABASE_PATH = join(mkdtempSync(join(tmpdir(), "xvaisle-alpcour-")), "store.sqlite");

const BANNED = ["fr", "ee"].join("");
const EM_DASH = "\u2014";
const EN_DASH = "\u2013";

function restore(name: string, previous: string | undefined) {
  if (previous === undefined) delete process.env[name];
  else process.env[name] = previous;
}

function htmlHas(html: string, text: string) {
  return html.includes(text) || html.includes(text.replaceAll('"', "&quot;"));
}

describe("Alpcour catalog", () => {
  it("keeps the two approved SKUs, prices, and copy guardrails", () => {
    assert.equal(visibleAlpcourSkus().length, 2);
    assert.equal(ALPCOUR_SKUS.length, 2);
    for (const sku of visibleAlpcourSkus()) {
      assert.equal(sku.priceCents, 5995);
      assert.equal(alpcourCents(sku.sku), 5995);
      assert.equal(pricedOwnStoreCents(sku.sku), 5995);
      assert.equal(sku.shippingCents, 0);
      assert.equal(alpcourProductPath(sku.sku), `/shop/${sku.sku}`);
      assert.equal(sku.shortTitle.length <= 30, true, sku.sku);
      const blob = [alpcourPublicBlob(sku), ALPCOUR_SHIPPING_LINE, ALPCOUR_TIMING_LINE, ALPCOUR_RETURNS_LINE].join("\n");
      assert.equal(new RegExp(`(?:^|[^A-Za-z0-9])${BANNED}(?:$|[^A-Za-z0-9])`, "i").test(blob), false, sku.sku);
      assert.equal(blob.includes(EM_DASH), false, sku.sku);
      assert.equal(blob.includes(EN_DASH), false, sku.sku);
      assert.equal(blob.includes("Shipping is included in the price."), true, sku.sku);
    }
    assert.equal(alpcourBySku("APC-FSSABK")?.shortTitle, "Folding Stadium Seat, Black");
    assert.equal(alpcourBySku("APC-RSSBK")?.shortTitle, "Reclining Stadium Seat, Black");
    assert.equal(
      ALPCOUR_RETURNS_FACT,
      "14 days from delivery. Contact us first to start a return. Unless it arrived damaged, defective or wrong, it must be unused and in its original packaging. You pay return shipping, unless your item arrived damaged, defective or wrong. Then we cover it. For a damaged or defective item, email us a photo within 7 days of delivery.",
    );
  });

  it("ships two unchanged 1000x1000 webp files", () => {
    for (const sku of visibleAlpcourSkus()) {
      const path = join(process.cwd(), "public", sku.image.src.slice(1));
      assert.equal(existsSync(path), true, path);
      assert.equal(statSync(path).size > 20 * 1024, true, path);
      assert.equal(sku.image.width, 1000);
      assert.equal(sku.image.height, 1000);
    }
  });
});

describe("Alpcour shop surfaces", () => {
  it("lists both SKUs on the shop index and Auto aisle", () => {
    const previous = process.env.SHOW_PRICES;
    delete process.env.SHOW_PRICES;
    try {
      const shop = renderToStaticMarkup(createElement(ShopScreen, { slug: "", listings: [] }));
      const auto = renderToStaticMarkup(createElement(ShopScreen, { slug: "auto-tools-gear", listings: [] }));
      const pets = renderToStaticMarkup(createElement(ShopScreen, { slug: "pets", listings: [] }));
      for (const sku of visibleAlpcourSkus()) {
        assert.equal(shop.includes(`/shop/${sku.sku}`), true, sku.sku);
        assert.equal(auto.includes(`/shop/${sku.sku}`), true, sku.sku);
        assert.equal(pets.includes(`/shop/${sku.sku}`), false, sku.sku);
        assert.equal(htmlHas(shop, sku.shortTitle), true, sku.sku);
        assert.equal(shop.includes(sku.image.src), true, sku.sku);
      }
    } finally {
      restore("SHOW_PRICES", previous);
    }
  });

  it("puts Alpcour cards on the Auto aisle below the hero", async () => {
    const html = renderToStaticMarkup(await AislePage({ params: Promise.resolve({ slug: "auto-tools-gear" }) }));
    assert.equal(html.includes("alpcour-heading"), true);
    for (const sku of visibleAlpcourSkus()) {
      assert.equal(html.includes(`/shop/${sku.sku}`), true, sku.sku);
      assert.equal(html.includes(sku.image.src), true, sku.sku);
    }
  });

  it("renders the product page with approved copy and a Phone field", () => {
    const previousCheckout = process.env.CHECKOUT_OPEN;
    const previousPrices = process.env.SHOW_PRICES;
    const previousKey = process.env.STRIPE_SECRET_KEY;
    process.env.CHECKOUT_OPEN = "1";
    process.env.SHOW_PRICES = "1";
    process.env.STRIPE_SECRET_KEY = "sk_test_ready";
    try {
      const sku = alpcourBySku("APC-FSSABK");
      assert.ok(sku);
      const html = renderToStaticMarkup(createElement(AlpcourProduct, { sku, origin: "http://127.0.0.1" }));
      assert.equal(htmlHas(html, sku.name), true);
      assert.equal(html.includes("$59.95"), true);
      assert.equal(html.includes(ALPCOUR_SHIPPING_LINE), true);
      assert.equal(html.includes(ALPCOUR_TIMING_LINE), true);
      assert.equal(html.includes(ALPCOUR_RETURNS_LINE), true);
      assert.equal(html.includes("Weight limit: 440 lb per Alpcour"), true);
      assert.equal(html.includes("Country of origin: Made in China"), true);
      assert.equal(html.includes("Folded size: Unknown"), true);
      assert.equal(html.includes("Add to cart"), true);
      assert.equal(html.includes('width="1000"'), true);
      const facts = renderToStaticMarkup(createElement(VerifiedFacts, { sku: sku.sku }));
      assert.equal(facts.includes(ALPCOUR_RETURNS_FACT), true);
    } finally {
      restore("CHECKOUT_OPEN", previousCheckout);
      restore("SHOW_PRICES", previousPrices);
      restore("STRIPE_SECRET_KEY", previousKey);
    }
  });

  it("shows approved short titles on ShopGrid cards and keeps the stored listing title", async () => {
    const { publicGridListings } = await import("./server/shop-catalog");
    const listings = publicGridListings() as ShopCard[];
    const folding = listings.find((item) => item.productId === "APC-FSSABK");
    assert.ok(folding);
    assert.equal(folding.title, "Alpcour Folding Stadium Seat with Armrests (Black)");
    assert.equal(alpcourCardTitle(folding.productId, folding.title), "Folding Stadium Seat, Black");
    const html = renderToStaticMarkup(
      createElement(ShopGrid, {
        kicker: "Featured",
        title: "In the store",
        lede: "Sold by XV-AIsle. Shipping is included in the price.",
        query: "",
        empty: "Nothing's on the shelves yet. We're picking the first pieces now.",
        limit: 4,
        homeFeatured: true,
        showPrices: true,
        initialListings: listings,
      }),
    );
    assert.equal(html.includes("Folding Stadium Seat, Black"), true);
    assert.equal(html.includes("Alpcour Folding Stadium Seat with Armrests (Black)"), false);
    const shop = renderToStaticMarkup(
      createElement(ShopGrid, {
        kicker: "Aisle",
        title: "Home and gifts",
        lede: "Sold by XV-AIsle. Shipping is included in the price.",
        query: "?aisle=home-and-gifts",
        empty: "This aisle is quiet for now.",
        catalog: true,
        showPrices: true,
        initialListings: listings.filter((item) => item.productId.startsWith("APC-")),
      }),
    );
    assert.equal(shop.includes("Folding Stadium Seat, Black"), true);
    assert.equal(shop.includes("Reclining Stadium Seat, Black"), true);
  });

  it("features APC-FSSABK, two teak pieces, and one American Dog, with fallback", async () => {
    const { publicGridListings } = await import("./server/shop-catalog");
    const listings = publicGridListings() as ShopCard[];
    assert.deepEqual(
      homeFeaturedListings(listings).map((item) => item.productId),
      ["APC-FSSABK", "TVL-059", "DS-3026", "AD-CP36"],
    );
    const withoutFolding = listings.filter((item) => item.productId !== "APC-FSSABK");
    assert.deepEqual(
      homeFeaturedListings(withoutFolding).map((item) => item.productId),
      ["TVL-059", "DS-3026", "AD-CP36", "APC-RSSBK"],
    );
    const html = renderToStaticMarkup(
      createElement(ShopGrid, {
        kicker: "Featured",
        title: "In the store",
        lede: "Sold by XV-AIsle. Shipping is included in the price.",
        query: "",
        empty: "Nothing's on the shelves yet. We're picking the first pieces now.",
        limit: 4,
        homeFeatured: true,
        showPrices: true,
        initialListings: listings,
      }),
    );
    const ids = [...html.matchAll(/href="\/shop\/([^"]+)"/g)].map((match) => match[1]);
    assert.deepEqual([...new Set(ids)].slice(0, 4), ["APC-FSSABK", "TVL-059", "DS-3026", "AD-CP36"]);
  });
});

describe("Alpcour checkout gates", () => {
  it("requires a valid US phone only for Alpcour", () => {
    assert.equal(normalizeUsPhone("203-555-0148"), "2035550148");
    assert.equal(normalizeUsPhone("1 (203) 555-0148"), "2035550148");
    assert.equal(normalizeUsPhone("555-0148"), null);
    assert.equal(alpcourPhoneIssue("", true), ALPCOUR_PHONE_ERROR);
    assert.equal(alpcourPhoneIssue("123", true), ALPCOUR_PHONE_ERROR);
    assert.equal(alpcourPhoneIssue("2035550148", true), null);
    assert.equal(alpcourPhoneIssue("", false), null);
  });

  it("allows continental US plus DC and blocks AK, HI, territories, military, and non-US", () => {
    assert.equal(alpcourDestinationIssue({ country: "US", region: "CT", postal: "06604", line1: "100 Example Street" }), null);
    assert.equal(alpcourDestinationIssue({ country: "US", region: "DC", postal: "20001", line1: "100 Example Street" }), null);
    for (const blocked of [
      { country: "US", region: "AK", postal: "99501", line1: "100 Example Street" },
      { country: "US", region: "HI", postal: "96813", line1: "100 Example Street" },
      { country: "US", region: "PR", postal: "00901", line1: "100 Example Street" },
      { country: "US", region: "AE", postal: "09012", line1: "APO AE 09012" },
      { country: "CA", region: "ON", postal: "M5V 1A1", line1: "100 Example Street" },
      { country: "US", region: "NY", postal: "90210", line1: "100 Example Street" },
    ]) {
      assert.equal(alpcourDestinationIssue(blocked), ALPCOUR_DESTINATION_ERROR, JSON.stringify(blocked));
    }
  });

  it("names PO boxes on otherwise deliverable addresses and keeps the continental message otherwise", () => {
    const deliverable = { country: "US", region: "CT", postal: "06604" };
    for (const poBox of [
      { ...deliverable, line1: "PO Box 12" },
      { ...deliverable, line1: "P.O. Box 12" },
      { ...deliverable, line1: "Post Office Box 12" },
      { ...deliverable, line1: "Box 123" },
      { ...deliverable, line1: "100 Example Street", line2: "PO Box 9" },
      { ...deliverable, line1: "100 Example Street", line2: "Box 45" },
    ]) {
      assert.equal(alpcourDestinationIssue(poBox), ALPCOUR_PO_BOX_ERROR, JSON.stringify(poBox));
    }
    for (const blocked of [
      { ...deliverable, line1: "APO AE 09012" },
      { ...deliverable, line1: "FPO AP 96362" },
      { ...deliverable, line1: "DPO AE 09701" },
      { ...deliverable, line1: "100 Example Street", line2: "APO AE 09012" },
      { country: "US", region: "AK", postal: "99501", line1: "PO Box 12" },
      { country: "US", region: "HI", postal: "96813", line1: "PO Box 12" },
      { country: "US", region: "AE", postal: "09012", line1: "PO Box 12" },
      { country: "CA", region: "ON", postal: "M5V 1A1", line1: "PO Box 12" },
      { country: "US", region: "NY", postal: "90210", line1: "PO Box 12" },
      { country: "US", region: "CT", postal: "99501", line1: "PO Box 12" },
    ]) {
      assert.equal(alpcourDestinationIssue(blocked), ALPCOUR_DESTINATION_ERROR, JSON.stringify(blocked));
    }
    assert.equal(teakDestinationMessage("US", "FL", "33101", "PO Box 12"), TEAK_EXCLUDED_ADDRESS);
    assert.equal(teakStreetLineRefused("PO Box 12"), true);
  });

  it("includes phone in the Alpcour fingerprint and leaves other carts unchanged", () => {
    const base = {
      qty: 1,
      name: "Test Buyer",
      line1: "100 Example Street",
      city: "Bridgeport",
      region: "CT",
      postal: "06604",
      country: "US",
    };
    const plain = checkoutFingerprint(base);
    const same = checkoutFingerprint({ ...base });
    const withPhone = checkoutFingerprint({ ...base, phone: "2035550148" });
    const otherPhone = checkoutFingerprint({ ...base, phone: "2035550199" });
    assert.equal(plain, same);
    assert.notEqual(plain, withPhone);
    assert.notEqual(withPhone, otherPhone);
  });

  it("refuses Alpcour checkout without a phone, with a bad phone, or to Alaska, and does not require phone elsewhere", async () => {
    const previousCheckout = process.env.CHECKOUT_OPEN;
    const previousKey = process.env.STRIPE_SECRET_KEY;
    process.env.CHECKOUT_OPEN = "1";
    process.env.STRIPE_SECRET_KEY = "sk_test_alpcour";
    try {
      const { POST } = await import("../app/api/store/checkout/route");
      const ship = {
        qty: 1,
        name: "Test Buyer",
        email: "buyer@example.com",
        line1: "100 Example Street",
        city: "Bridgeport",
        region: "CT",
        postal: "06604",
        country: "US",
      };
      const missing = await POST(
        new Request("http://127.0.0.1/api/store/checkout", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ ...ship, productId: "APC-FSSABK" }),
        }),
      );
      assert.equal(missing.status, 400);
      assert.equal(((await missing.json()) as { error: string }).error, ALPCOUR_PHONE_ERROR);

      const invalid = await POST(
        new Request("http://127.0.0.1/api/store/checkout", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ ...ship, productId: "APC-FSSABK", phone: "123" }),
        }),
      );
      assert.equal(invalid.status, 400);
      assert.equal(((await invalid.json()) as { error: string }).error, ALPCOUR_PHONE_ERROR);

      const alaska = await POST(
        new Request("http://127.0.0.1/api/store/checkout", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            ...ship,
            productId: "APC-RSSBK",
            phone: "2035550148",
            region: "AK",
            postal: "99501",
            city: "Anchorage",
          }),
        }),
      );
      assert.equal(alaska.status, 400);
      assert.equal(((await alaska.json()) as { error: string }).error, ALPCOUR_DESTINATION_ERROR);

      const poBox = await POST(
        new Request("http://127.0.0.1/api/store/checkout", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            ...ship,
            productId: "APC-FSSABK",
            phone: "2035550148",
            line1: "PO Box 12",
          }),
        }),
      );
      assert.equal(poBox.status, 400);
      assert.equal(((await poBox.json()) as { error: string }).error, ALPCOUR_PO_BOX_ERROR);

      const poBoxLine2 = await POST(
        new Request("http://127.0.0.1/api/store/checkout", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            ...ship,
            productId: "APC-RSSBK",
            phone: "2035550148",
            line2: "PO Box 9",
          }),
        }),
      );
      assert.equal(poBoxLine2.status, 400);
      assert.equal(((await poBoxLine2.json()) as { error: string }).error, ALPCOUR_PO_BOX_ERROR);

      const apo = await POST(
        new Request("http://127.0.0.1/api/store/checkout", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            ...ship,
            productId: "APC-FSSABK",
            phone: "2035550148",
            line1: "APO AE 09012",
          }),
        }),
      );
      assert.equal(apo.status, 400);
      assert.equal(((await apo.json()) as { error: string }).error, ALPCOUR_DESTINATION_ERROR);

      const dog = await POST(
        new Request("http://127.0.0.1/api/store/checkout", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ ...ship, productId: "AD-CP36", city: "Denver", region: "CO", postal: "80202" }),
        }),
      );
      const dogBody = (await dog.json()) as { error?: string };
      assert.notEqual(dogBody.error, ALPCOUR_PHONE_ERROR);
    } finally {
      restore("CHECKOUT_OPEN", previousCheckout);
      restore("STRIPE_SECRET_KEY", previousKey);
    }
  });
});

describe("Alpcour routing, catalog, and assay", () => {
  it("routes both SKUs to Alpcour in team mode and puts phone on the sheet", () => {
    const vendor = DEFAULT_VENDOR_ROUTES.find((route) => route.id === "alpcour");
    assert.ok(vendor);
    assert.equal(vendor?.mode, "team");
    assert.equal(vendor?.orderMethod, "Email order to info@alpcour.com, then pay their invoice link by card");
    assert.equal(matchVendor({ sku: "APC-FSSABK" }).id, "alpcour");
    const teak = DEFAULT_VENDOR_ROUTES.find((route) => route.id === "anderson-teak");
    assert.ok(teak);
    const teakSheet = renderTeamOrderSheet({
      vendor: teak,
      order: {
        number: "XV-9",
        paidAt: Date.UTC(2026, 11, 29, 17),
        shipToName: "Ada Buyer",
        shipToLine1: "100 Example Street",
        shipToLine2: "",
        shipToCity: "Sample City",
        shipToState: "CA",
        shipToPostal: "94107",
        shipToCountry: "US",
        shipToPhone: "2035550148",
        rush: false,
        lines: [
          {
            sku: "KC-033",
            title: "Aston Kitchen Cart",
            qty: 1,
            personalization: null,
            rush: false,
            shipDaysMax: 2,
            supplierCostUnitCents: null,
          },
        ],
      },
    });
    assert.equal(teakSheet.text.includes("ship_to_phone:"), false);

    const sheet = renderTeamOrderSheet({
      vendor: vendor!,
      order: {
        number: "XV-10",
        paidAt: Date.UTC(2026, 11, 29, 17),
        shipToName: "Ada Buyer",
        shipToLine1: "100 Example Street",
        shipToLine2: "",
        shipToCity: "Bridgeport",
        shipToState: "CT",
        shipToPostal: "06604",
        shipToCountry: "US",
        shipToPhone: "2035550148",
        rush: false,
        lines: [
          {
            sku: "APC-FSSABK",
            title: "Alpcour Folding Stadium Seat with Armrests (Black)",
            qty: 1,
            personalization: null,
            rush: false,
            shipDaysMax: 2,
            supplierCostUnitCents: null,
          },
        ],
      },
    });
    assert.equal(sheet.subject, "[XV-AIsle ORDER] XV-10 Alpcour");
    assert.equal(sheet.text.includes("ship_to_phone: 2035550148"), true);
    assert.equal(sheet.text.includes("line_1_sku: APC-FSSABK"), true);
    assert.equal(sheet.text.includes("line_1_qty: 1"), true);
    assert.equal(sheet.text.includes("ship_to_name: Ada Buyer"), true);
    const parsed = parseTeamOrderSheet(sheet.text);
    assert.equal(parsed.shipToPhone, "2035550148");
    assert.equal(parsed.lines[0]?.sku, "APC-FSSABK");
  });

  it("publishes catalog, sitemap paths, and signed assay records", async () => {
    const previousCheckout = process.env.CHECKOUT_OPEN;
    const previousKey = process.env.STRIPE_SECRET_KEY;
    process.env.CHECKOUT_OPEN = "1";
    process.env.STRIPE_SECRET_KEY = "sk_test_alpcour_catalog";
    try {
      const { GET } = await import("../app/catalog.json/route");
      const doc = (await (await GET()).json()) as { items: { sku: string; availability: string; price: number }[] };
      assert.equal(doc.items.length, 23);
      assert.equal(agentCatalogItems().length, 23);
      for (const sku of visibleAlpcourSkus()) {
        const item = catalogItemBySku(sku.sku);
        assert.ok(item, sku.sku);
        assert.equal(item.availability, "InStock");
        assert.equal(item.priceCents, 5995);
        const row = doc.items.find((entry) => entry.sku === sku.sku);
        assert.equal(row?.availability, "InStock");
        const offers = catalogProductJsonLd(item, true).offers as { availability: string };
        assert.equal(offers.availability, "https://schema.org/InStock");
        const record = assayRecordBySku(sku.sku);
        assert.equal(record?.ledgerStatus, "VERIFIED");
        assert.equal(record?.maker, "Alpcour");
        assert.equal(record?.shipFrom, "Bridgeport, CT");
        assert.equal(record?.returnAddressConfirmed, true);
        assert.equal(record?.overlay.stamp, "Checked Dec 30 · Valid until Jan 7");
        assert.equal(record?.materials.includes("Country of origin: Made in China."), true);
        assert.equal(record?.ledger.builtFrom.includes("weight limit: 440 lb per Alpcour"), true);
        assert.equal(record?.prop65CpscStatus.startsWith("No Prop 65 warning per Alpcour."), true);
        assert.deepEqual(record?.needsReviewReasons, []);
        const signed = signedAssayDocument(sku.sku);
        assert.equal(signed?.sku, sku.sku);
        assert.equal(typeof signed?.signature, "string");
      }
      const catalog = agentCatalogDocument();
      assert.equal(catalog.items.filter((item) => item.sku.startsWith("APC-")).length, 2);
      const { sitemapListsProduct } = await import("../app/sitemap");
      for (const sku of visibleAlpcourSkus()) {
        assert.equal(alpcourSitemapPaths().includes(`/shop/${sku.sku}`), true, sku.sku);
        assert.equal(
          sitemapListsProduct({
            productId: sku.sku,
            supplierName: "Alpcour",
            published: true,
            hiddenFromShop: false,
            title: sku.name,
            shipsFrom: "Bridgeport, CT",
            supplierUsConfirmed: true,
            image: sku.image.src,
            kind: "single",
          }),
          false,
          sku.sku,
        );
      }
    } finally {
      restore("CHECKOUT_OPEN", previousCheckout);
      restore("STRIPE_SECRET_KEY", previousKey);
    }
  });

  it("seeds listings on boot and keeps the phone off the buyer payload", async () => {
    const previousCheckout = process.env.CHECKOUT_OPEN;
    process.env.CHECKOUT_OPEN = "1";
    try {
      const { getDb } = await import("./server/db");
      const { getListing, createPendingOrder, getOrder } = await import("./server/store");
      getDb();
      const listing = getListing("APC-FSSABK");
      assert.ok(listing);
      assert.equal(listing.published, true);
      assert.equal(listing.priceCents, 5995);
      assert.equal(listing.aisle, "auto-tools-gear");
      assert.equal(listing.shipDaysMin, 2);
      assert.equal(listing.shipDaysMax, 2);
      assert.equal(listing.shipsFrom, "Bridgeport, CT");
      const created = createPendingOrder({
        productId: "APC-FSSABK",
        qty: 1,
        ship: {
          name: "Test Buyer",
          email: "buyer@example.com",
          line1: "100 Example Street",
          city: "Bridgeport",
          region: "CT",
          postal: "06604",
          country: "US",
          phone: "2035550148",
        },
      });
      assert.equal("error" in created, false);
      if (!("error" in created)) {
        assert.equal(created.order.shipPhone, "2035550148");
        assert.equal(created.order.amountCents, 5995);
        const stored = getOrder(created.order.id);
        assert.equal(stored?.shipPhone, "2035550148");
        assert.equal("shipPhone" in buyerOrder(created.order), false);
      }
    } finally {
      restore("CHECKOUT_OPEN", previousCheckout);
    }
  });
});
