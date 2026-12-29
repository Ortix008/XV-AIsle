import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  ASSAY_CHECKED_AT,
  ASSAY_PRICE_STOCK_EXPIRES_ON,
  ASSAY_PRICE_STOCK_RECHECK,
  ASSAY_RECORDS,
  assayRecordBySku,
  assaySkus,
} from "./assay-records";
import { assayCardView, assayKeyDocument, signedAssayDocument } from "./assay-live";
import { verifyAssaySignature } from "./assay-signing";
import { canonicalAisleSkuPath } from "./aisle-sku-route";
import { shopperSkuCheckoutRefused } from "./teak-buy";
import { getDb } from "./server/db";
import { AmericanDogProduct } from "../components/american-dog-product";
import { americanDogBySku } from "./american-dog";
import robots from "../app/robots";

process.env.DATABASE_PATH = join(mkdtempSync(join(tmpdir(), "xvaisle-assay-")), "store.sqlite");
process.env.CHECKOUT_OPEN = "1";

const BANNED = ["fr", "ee"].join("");
const EM_DASH = "\u2014";
const EN_DASH = "\u2013";
const HOLD_SKUS = ["KC-033", "TVL-059"] as const;
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const UNCONFIRMED_STOCK_SKUS = [
  "EL-HC-CUP",
  "EL-HC-GABLE",
  "EL-HC-BUNDLE",
  "EL-LP-CAKE",
  "EL-LD-GIRL",
  "EL-LD-BOY",
] as const;

function wholeWord(text: string, word: string) {
  return new RegExp(`(?:^|[^A-Za-z0-9])${word}(?:$|[^A-Za-z0-9])`, "i").test(text);
}

describe("Phase 1 assay records", () => {
  it("covers all 23 live SKUs with honest statuses and Unknown fields", () => {
    assert.equal(ASSAY_RECORDS.length, 23);
    assert.equal(assaySkus().length, 23);
    const verified = ASSAY_RECORDS.filter((row) => row.ledgerStatus === "VERIFIED");
    const review = ASSAY_RECORDS.filter((row) => row.ledgerStatus === "Needs review");
    assert.equal(verified.length, 10);
    assert.equal(review.length, 13);
    assert.equal(ASSAY_RECORDS.find((row) => row.sku === "AD-RALG")?.dimensions.includes("Unknown"), true);
    assert.equal(ASSAY_RECORDS.find((row) => row.sku === "EL-HC-CUP")?.dimensions.includes("Unknown"), true);
    for (const row of ASSAY_RECORDS) {
      const blob = JSON.stringify(row);
      assert.equal(wholeWord(blob, BANNED), false, row.sku);
      assert.equal(blob.includes(EM_DASH), false, row.sku);
      assert.equal(blob.includes(EN_DASH), false, row.sku);
      assert.equal(/\bbest\b/i.test(blob), false, row.sku);
      assert.equal(/\boperator\b/i.test(blob), false, row.sku);
      assert.equal(/\b30-day\b/i.test(blob), false, row.sku);
      assert.equal(blob.includes("@"), false, row.sku);
    }
    for (const row of ASSAY_RECORDS) {
      if (row.sku.startsWith("AD-")) assert.equal(row.shipFrom, "Denver, CO", row.sku);
      else if (row.sku.startsWith("EL-")) assert.equal(row.shipFrom, "Elaverix Party Studio (US studio)", row.sku);
      else if (row.sku.startsWith("APC-")) assert.equal(row.shipFrom, "Bridgeport, CT", row.sku);
      else assert.equal(row.shipFrom, "Anderson Teak's US warehouse", row.sku);
    }
  });
});

describe("signed assay endpoints", () => {
  it("publishes a verifiable Ed25519 key and signs every SKU", async () => {
    const { GET: keyGet } = await import("../app/.well-known/xvaisle-assay-key.json/route");
    const { GET: assayGet } = await import("../app/assay/[sku]/route");
    const keyResponse = keyGet();
    const key = (await keyResponse.json()) as {
      algorithm: string;
      key_id: string;
      key_mode: string;
      public_key: string;
    };
    assert.equal(key.algorithm, "Ed25519");
    assert.equal(key.key_id, "xvaisle-assay-ephemeral-preview");
    assert.equal(key.key_mode, "ephemeral-preview");
    assert.equal(assayKeyDocument().public_key, key.public_key);

    for (const sku of assaySkus()) {
      const response = await assayGet(new Request(`http://127.0.0.1/assay/${sku}.json`), {
        params: Promise.resolve({ sku: `${sku}.json` }),
      });
      assert.equal(response.status, 200, sku);
      const body = (await response.json()) as Record<string, unknown>;
      const signature = String(body.signature);
      const unsigned = { ...body };
      delete unsigned.signature;
      delete unsigned.algorithm;
      delete unsigned.key_id;
      delete unsigned.key_mode;
      assert.equal(verifyAssaySignature(unsigned, signature, key.public_key), true, sku);
      assert.equal(body.sku, sku);
      assert.equal(signedAssayDocument(sku)?.sku, sku);
      if (sku.startsWith("AD-")) assert.equal(body.ship_from, "Denver, CO", sku);
      else if (sku.startsWith("EL-")) assert.equal(body.ship_from, "Elaverix Party Studio (US studio)", sku);
      else if (sku.startsWith("APC-")) assert.equal(body.ship_from, "Bridgeport, CT", sku);
      else assert.equal(body.ship_from, "Anderson Teak's US warehouse", sku);
    }
  });

  it("keeps Elaverix signed assay lines free of rush wording", async () => {
    const { GET: assayGet } = await import("../app/assay/[sku]/route");
    const timing =
      "Made to order in 5 to 7 business days; carrier transit days: Unknown. Shipping is included in the price.";
    const skipCake =
      "You need a returnable item for change of mind or last-minute delivery. Personalized to order, decorative only, and non-returnable unless damaged or wrong.";
    const skipPumpkin =
      "You want a child's name added (this topper personalizes age only), need change-of-mind returns, or need last-minute delivery.";
    const elSkus = ["EL-HC-CAKE", "EL-HC-CUP", "EL-HC-GABLE", "EL-HC-BUNDLE", "EL-LD-GIRL", "EL-LD-BOY", "EL-LP-CAKE"];
    for (const sku of elSkus) {
      const record = assayRecordBySku(sku);
      assert.ok(record, sku);
      assert.equal(record.ledger.timing, timing, sku);
      assert.equal(/\brush\b/i.test(JSON.stringify(record)), false, sku);
      const doc = signedAssayDocument(sku);
      assert.ok(doc, sku);
      assert.equal(doc.ledger.timing, timing, sku);
      const response = await assayGet(new Request(`http://127.0.0.1/assay/${sku}.json`), {
        params: Promise.resolve({ sku: `${sku}.json` }),
      });
      assert.equal(response.status, 200, sku);
      const body = (await response.json()) as {
        signature: string;
        ledger: { timing: string; skipIf: string };
      };
      const unsigned = { ...body } as Record<string, unknown>;
      delete unsigned.signature;
      delete unsigned.algorithm;
      delete unsigned.key_id;
      delete unsigned.key_mode;
      const key = assayKeyDocument();
      assert.equal(verifyAssaySignature(unsigned, body.signature, key.public_key), true, sku);
      assert.equal(body.ledger.timing, timing, sku);
      assert.equal(/\brush\b/i.test(JSON.stringify(body)), false, sku);
    }
    assert.equal(assayRecordBySku("EL-HC-CAKE")?.ledger.skipIf, skipCake);
    assert.equal(assayRecordBySku("EL-LD-GIRL")?.ledger.skipIf, skipCake);
    assert.equal(assayRecordBySku("EL-LD-BOY")?.ledger.skipIf, skipCake);
    assert.equal(assayRecordBySku("EL-LP-CAKE")?.ledger.skipIf, skipPumpkin);
    assert.equal(
      assayRecordBySku("DS-3026")?.ledger.skipIf.includes("rush shipping"),
      true,
    );
  });

  it("extends catalog.json with assay fields", async () => {
    const { GET } = await import("../app/catalog.json/route");
    const doc = (await (await GET()).json()) as {
      assayKeyUrl: string;
      items: { sku: string; assayUrl: string; assayStatus: string; checkedAt: string; expiresAt: string }[];
    };
    assert.equal(doc.assayKeyUrl, "/.well-known/xvaisle-assay-key.json");
    assert.equal(doc.items.length, 23);
    for (const item of doc.items) {
      const record = assayRecordBySku(item.sku);
      assert.ok(record, item.sku);
      assert.equal(item.assayUrl, `/assay/${item.sku}.json`);
      assert.equal(typeof item.assayStatus, "string");
      assert.equal(item.checkedAt, record.checkedAt, item.sku);
      assert.equal(item.expiresAt, record.expiresAt.price_stock, item.sku);
    }
  });

  it("renews price_stock stamps for 19 SKUs and holds KC-033 and TVL-059", () => {
    const renewed = Object.keys(ASSAY_PRICE_STOCK_RECHECK);
    assert.equal(renewed.length, 19);
    assert.equal(ASSAY_RECORDS.length, 23);
    for (const sku of HOLD_SKUS) {
      const record = assayRecordBySku(sku);
      assert.ok(record, sku);
      assert.equal(record.checkedAt, ASSAY_CHECKED_AT, sku);
      assert.equal(record.expiresAt.price_stock, ASSAY_PRICE_STOCK_EXPIRES_ON, sku);
      assert.equal(record.ledgerStatus, "VERIFIED", sku);
    }
    for (const sku of renewed) {
      const expected = ASSAY_PRICE_STOCK_RECHECK[sku];
      const record = assayRecordBySku(sku);
      assert.ok(expected, sku);
      assert.ok(record, sku);
      assert.equal(record.checkedAt, expected.checkedAt, sku);
      assert.equal(record.expiresAt.price_stock, expected.priceStockExpiresAt, sku);
      assert.equal(
        Date.parse(record.expiresAt.price_stock) - Date.parse(record.checkedAt),
        SEVEN_DAYS_MS,
        sku,
      );
      if (sku.startsWith("AD-") || sku.startsWith("EL-")) {
        assert.equal(record.ledgerStatus, "Needs review", sku);
      } else {
        assert.equal(record.ledgerStatus, "VERIFIED", sku);
      }
    }
    for (const sku of UNCONFIRMED_STOCK_SKUS) {
      const record = assayRecordBySku(sku);
      assert.ok(record, sku);
      assert.equal(record.ledgerStatus, "Needs review", sku);
      assert.equal(JSON.stringify(record).includes("Unknown"), true, sku);
    }
  });

  it("derives Anderson overlay stamps from the price_stock re-check", () => {
    const renewedAnderson = ["LS-024", "CT-4320", "TB-020MS", "DS-3026", "TBF-5080R", "PL-001"];
    for (const sku of HOLD_SKUS) {
      assert.equal(assayRecordBySku(sku)?.overlay.stamp, "Checked Dec 26 · Valid until Jan 2", sku);
    }
    for (const sku of renewedAnderson) {
      assert.equal(assayRecordBySku(sku)?.overlay.stamp, "Checked Dec 28 · Valid until Jan 4", sku);
    }
    for (const sku of assaySkus()) {
      if (sku.startsWith("AD-") || sku.startsWith("EL-")) {
        assert.equal(assayRecordBySku(sku)?.overlay.stamp, "Needs review · US return address pending", sku);
      }
    }
  });

  it("keeps the 19 renewed SKUs live on 2027-01-03 while holds re-verify", async () => {
    const live = await import("./assay-live");
    const onJan3 = new Date("2027-01-03T12:00:00Z");
    for (const sku of HOLD_SKUS) {
      assert.equal(live.assayLiveStatus(sku, onJan3), "re_verifying", sku);
    }
    for (const sku of Object.keys(ASSAY_PRICE_STOCK_RECHECK)) {
      const status = live.assayLiveStatus(sku, onJan3);
      assert.notEqual(status, "re_verifying", sku);
      const record = assayRecordBySku(sku);
      assert.equal(status, record?.ledgerStatus, sku);
    }
  });

  it("signs renewed assay records with a test Ed25519 key", () => {
    const previous = process.env.ASSAY_SIGNING_PRIVATE_KEY;
    const { privateKey } = generateKeyPairSync("ed25519");
    process.env.ASSAY_SIGNING_PRIVATE_KEY = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
    try {
      const key = assayKeyDocument();
      assert.equal(key.algorithm, "Ed25519");
      assert.equal(key.key_mode, "configured");
      for (const sku of assaySkus()) {
        const doc = signedAssayDocument(sku);
        assert.ok(doc, sku);
        const { signature, algorithm, key_id, key_mode, ...unsigned } = doc;
        void algorithm;
        void key_id;
        void key_mode;
        assert.equal(verifyAssaySignature(unsigned, signature, key.public_key), true, sku);
        const record = assayRecordBySku(sku);
        assert.equal(doc.checked_at, record?.checkedAt, sku);
        assert.equal(doc.expires_at.price_stock, record?.expiresAt.price_stock, sku);
      }
    } finally {
      if (previous === undefined) delete process.env.ASSAY_SIGNING_PRIVATE_KEY;
      else process.env.ASSAY_SIGNING_PRIVATE_KEY = previous;
    }
  });
});

describe("assay pause gate", () => {
  it("refuses checkout for manual overrides and keeps Needs review buyable otherwise", () => {
    assert.equal(shopperSkuCheckoutRefused({ productId: "AD-RALG" }), false);
    assert.equal(shopperSkuCheckoutRefused({ productId: "EL-HC-CAKE" }), false);
    getDb()
      .prepare("INSERT INTO assay_overrides (sku, paused, reason, updated_at) VALUES (?, 1, ?, ?)")
      .run("AD-RALG", "manual pause", Date.now());
    assert.equal(shopperSkuCheckoutRefused({ productId: "AD-RALG" }), true);
    getDb().prepare("DELETE FROM assay_overrides WHERE sku = ?").run("AD-RALG");
    assert.equal(shopperSkuCheckoutRefused({ productId: "AD-RALG" }), false);
  });

  it("keeps checkout open during the 72-hour re-verifying window", async () => {
    const live = await import("./assay-live");
    const grace = new Date("2027-01-03T00:00:00Z");
    const stillGrace = new Date("2027-01-05T23:59:59.999Z");
    assert.equal(live.assayLiveStatus("KC-033", new Date("2027-01-02T23:59:59.999Z")), "VERIFIED");
    assert.equal(live.assayLiveStatus("AD-CP36", new Date("2027-01-02T23:59:59.999Z")), "Needs review");
    assert.equal(live.assayLiveStatus("KC-033", grace), "re_verifying");
    assert.equal(live.assayLiveStatus("AD-CP36", stillGrace), "re_verifying");
    assert.equal(live.assayCheckoutPaused("KC-033", grace), false);
    assert.equal(live.assayCheckoutPaused("AD-CP36", stillGrace), false);
    const doc = live.signedAssayDocument("KC-033", grace);
    const view = live.assayCardView("KC-033", grace);
    assert.equal(doc?.status, "re_verifying");
    assert.equal(doc?.overlay.stamp, "Re-verifying (last checked Dec 26)");
    assert.equal(view?.status, "re_verifying");
    assert.equal(view?.paused, false);
    assert.equal(view?.stamp, "Re-verifying (last checked Dec 26)");
    live.setAssayClockForTests(grace);
    try {
      assert.equal(shopperSkuCheckoutRefused({ productId: "KC-033" }), false);
      const { POST } = await import("../app/api/store/checkout/route");
      const response = await POST(
        new Request("http://127.0.0.1/api/store/checkout", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            productId: "KC-033",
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
      assert.notEqual(response.status, 409);
    } finally {
      live.setAssayClockForTests(null);
    }
  });

  it("pauses checkout after the 72-hour cutoff", async () => {
    const live = await import("./assay-live");
    const cutoff = new Date("2027-01-06T00:00:00Z");
    assert.equal(live.assayCheckoutPaused("KC-033", cutoff), true);
    assert.equal(live.assayLiveStatus("KC-033", cutoff), "paused");
    const doc = live.signedAssayDocument("KC-033", cutoff);
    const view = live.assayCardView("KC-033", cutoff);
    assert.equal(doc?.status, "paused");
    assert.equal(doc?.overlay.stamp, "Paused while re-verifying");
    assert.equal(view?.paused, true);
    assert.equal(view?.stamp, "Paused while re-verifying");
    live.setAssayClockForTests(cutoff);
    try {
      assert.equal(shopperSkuCheckoutRefused({ productId: "KC-033" }), true);
      const { POST } = await import("../app/api/store/checkout/route");
      const response = await POST(
        new Request("http://127.0.0.1/api/store/checkout", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            productId: "KC-033",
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
      assert.equal(response.status, 409);
      const body = (await response.json()) as { error?: string };
      assert.equal(body.error, "This item is paused while we re-check its facts. Please check back soon.");
    } finally {
      live.setAssayClockForTests(null);
    }
    assert.equal(live.assayPriceDrifted("KC-033", 1), true);
    assert.equal(live.assayPriceDrifted("KC-033"), false);
  });

  it("uses a paused stamp that does not say Valid until", () => {
    getDb()
      .prepare("INSERT INTO assay_overrides (sku, paused, reason, updated_at) VALUES (?, 1, ?, ?)")
      .run("KC-033", "manual pause", Date.now());
    const doc = signedAssayDocument("KC-033");
    const view = assayCardView("KC-033");
    assert.equal(doc?.status, "paused");
    assert.equal(String(doc?.overlay.stamp).includes("Valid until"), false);
    assert.equal(doc?.overlay.stamp, "Paused while re-verifying");
    assert.equal(view?.stamp.includes("Valid until"), false);
    assert.equal(view?.stamp, "Paused while re-verifying");
    getDb().prepare("DELETE FROM assay_overrides WHERE sku = ?").run("KC-033");
    assert.equal(signedAssayDocument("KC-033")?.overlay.stamp.includes("Valid until"), true);
  });
});

describe("aisle SKU routes", () => {
  it("sends mistaken brand SKU URLs to the canonical page", () => {
    assert.equal(canonicalAisleSkuPath("american-dog", "AD-RALG"), "/shop/AD-RALG");
    assert.equal(canonicalAisleSkuPath("pets", "AD-RALG"), "/shop/AD-RALG");
    assert.equal(canonicalAisleSkuPath("elaverix", "EL-HC-CAKE"), "/shop/EL-HC-CAKE");
    assert.equal(canonicalAisleSkuPath("events-party-crafts", "EL-HC-CAKE"), "/shop/EL-HC-CAKE");
    assert.equal(canonicalAisleSkuPath("alpcour", "APC-FSSABK"), "/shop/APC-FSSABK");
    assert.equal(canonicalAisleSkuPath("auto-tools-gear", "APC-FSSABK"), "/shop/APC-FSSABK");
    assert.equal(canonicalAisleSkuPath("anderson-teak", "CT-4320"), "/aisles/anderson-teak/CT-4320");
    assert.equal(canonicalAisleSkuPath("not-a-brand", "NOPE"), null);
  });

  it("keeps every live brand SKU on a canonical path instead of a crash", () => {
    for (const sku of assaySkus()) {
      const slug = sku.startsWith("AD-")
        ? "american-dog"
        : sku.startsWith("EL-")
          ? "elaverix"
          : sku.startsWith("APC-")
            ? "alpcour"
            : "anderson-teak";
      const path = canonicalAisleSkuPath(slug, sku);
      assert.ok(path, sku);
      assert.equal(path.includes(sku), true, sku);
    }
    assert.equal(canonicalAisleSkuPath("american-dog", "AD-RALG"), "/shop/AD-RALG");
    assert.equal(canonicalAisleSkuPath("not-a-brand", "MISSING"), null);
  });

  it("renders Maker's Ledger HTML for AD-RALG without a crash", () => {
    const sku = americanDogBySku("AD-RALG");
    assert.ok(sku);
    const html = renderToStaticMarkup(createElement(AmericanDogProduct, { sku, origin: "http://127.0.0.1" }));
    assert.equal(html.includes("Maker"), true);
    assert.equal(html.includes("/assay/AD-RALG.json"), true);
    assert.equal(html.includes("Unknown"), true);
    assert.equal(html.includes("assay-btn"), true);
  });
});

describe("robots", () => {
  it("allows assay and well-known paths", () => {
    const doc = robots();
    const rules = Array.isArray(doc.rules) ? doc.rules[0] : doc.rules;
    const allow = rules && "allow" in rules ? rules.allow : [];
    const disallow = rules && "disallow" in rules ? rules.disallow : [];
    const allowText = Array.isArray(allow) ? allow.join(" ") : String(allow);
    const disallowText = Array.isArray(disallow) ? disallow.join(" ") : String(disallow);
    assert.equal(allowText.includes("/assay/"), true);
    assert.equal(allowText.includes("/.well-known/"), true);
    assert.equal(disallowText.includes("/assay"), false);
    assert.equal(disallowText.includes("/.well-known"), false);
  });
});
