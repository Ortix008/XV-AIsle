import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextRequest } from "next/server";
import AssayIndexPage, { metadata } from "@/app/assay/page";
import { agentCatalogDocument } from "./agent-catalog";
import { assayIndexRows, assayStatusLabel } from "./assay-live";
import { ASSAY_INDEX_LEAD, ASSAY_KEY_PATH } from "./assay-records";
import { sitemapPagePaths } from "./sitemap-paths";
import { proxy } from "../proxy";

process.env.DATABASE_PATH = join(mkdtempSync(join(tmpdir(), "xvaisle-assay-index-")), "store.sqlite");
process.env.CHECKOUT_OPEN = "1";
process.env.STRIPE_SECRET_KEY = "sk_test_assay_index";

const BANNED = ["fr", "ee"].join("");
const EM_DASH = "\u2014";
const EN_DASH = "\u2013";

function wholeWord(text: string, word: string) {
  return new RegExp(`(?:^|[^A-Za-z0-9])${word}(?:$|[^A-Za-z0-9])`, "i").test(text);
}

function htmlText(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

describe("assay index", () => {
  it("lists exactly the InStock catalog SKUs with shop and assay links", () => {
    const inStock = agentCatalogDocument()
      .items.filter((item) => item.availability === "InStock")
      .map((item) => item.sku);
    const rows = assayIndexRows();
    assert.equal(inStock.length, 21);
    assert.equal(rows.length, 21);
    assert.deepEqual(
      rows.map((row) => row.sku),
      inStock,
    );
    const html = renderToStaticMarkup(createElement(AssayIndexPage));
    assert.equal(html.includes("<h1>Assay Mode</h1>"), true);
    assert.equal(html.includes(ASSAY_INDEX_LEAD), true);
    assert.equal((html.match(/<h1\b/g) ?? []).length, 1);
    assert.equal(html.includes('href="/catalog.json"'), true);
    assert.equal(html.includes(`href="${ASSAY_KEY_PATH}"`), true);
    assert.equal(html.includes('href="/how-we-judge"'), true);
    assert.equal(html.includes("<table"), true);
    assert.equal((html.match(/href="\/assay\/[^"]+\.json"/g) ?? []).length, inStock.length);
    for (const row of rows) {
      assert.equal(html.includes(htmlText(row.title)), true, row.sku);
      assert.equal(html.includes(row.sku), true, row.sku);
      assert.equal(html.includes(row.statusLabel), true, row.sku);
      assert.equal(html.includes(`href="${row.shopPath}"`), true, row.sku);
      assert.equal(html.includes(`href="${row.assayHref}"`), true, row.sku);
      assert.equal(row.shopPath, `/shop/${row.sku}`);
      assert.equal(row.assayHref, `/assay/${row.sku}.json`);
      assert.equal(row.statusLabel, assayStatusLabel(row.status));
    }
    assert.equal(wholeWord(html, BANNED), false);
    assert.equal(html.includes(EM_DASH), false);
    assert.equal(html.includes(EN_DASH), false);
    assert.equal(/\bbest\b/i.test(html), false);
    assert.equal(/\boperator\b/i.test(html), false);
    assert.equal(/\b30-day\b/i.test(html), false);
    assert.equal(metadata.description, ASSAY_INDEX_LEAD);
    assert.equal(metadata.alternates && "canonical" in metadata.alternates ? metadata.alternates.canonical : "", "https://xvaisle.com/assay");
    assert.equal(sitemapPagePaths([]).includes("/assay"), true);
  });

  it("rewrites /assay/ to the index and keeps other trailing slashes on a 308", () => {
    const assaySlash = proxy(new NextRequest("https://xvaisle.com/assay/"));
    assert.equal(assaySlash.status, 200);
    assert.equal(assaySlash.headers.get("location"), null);
    const rewrite = assaySlash.headers.get("x-middleware-rewrite") ?? "";
    assert.equal(new URL(rewrite).pathname, "/assay");

    const aboutSlash = proxy(new NextRequest("https://xvaisle.com/about/"));
    assert.equal(aboutSlash.status, 308);
    assert.equal(new URL(aboutSlash.headers.get("location") ?? "", "https://xvaisle.com").pathname, "/about");
  });
});
