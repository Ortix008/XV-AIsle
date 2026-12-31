import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { agentCatalogItems, catalogItemBySku, type AgentCatalogItem } from "./agent-catalog";
import { visibleAndersonSkus } from "./anderson-teak";
import { assaySkus } from "./assay-records";
import { SITEMAP_PATHS } from "./sitemap-paths";
import {
  catalogSkuInXFeed,
  plainCatalogText,
  xCatalogFeedItems,
  xCatalogFeedRow,
  xCatalogFeedXml,
  xmlEscape,
} from "./x-catalog-feed";
import robots from "../app/robots";

process.env.DATABASE_PATH = join(mkdtempSync(join(tmpdir(), "xvaisle-x-feed-")), "store.sqlite");
process.env.CHECKOUT_OPEN = "1";
process.env.STRIPE_SECRET_KEY = "sk_test_x_catalog_feed";

function itemBlocks(xml: string) {
  return xml.split("<item>").slice(1).map((block) => block.split("</item>")[0] ?? "");
}

function tagValue(block: string, tag: string) {
  const match = new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`).exec(block);
  return match?.[1] ?? "";
}

function assertWellFormed(xml: string) {
  assert.equal(xml.startsWith(`<?xml version="1.0" encoding="UTF-8"?>`), true);
  const stripped = xml.replace(/<\?xml[\s\S]*?\?>/, "");
  const tags = stripped.match(/<\/?[^>]+>/g) ?? [];
  const stack: string[] = [];
  for (const raw of tags) {
    if (raw.startsWith("</")) {
      const name = raw.slice(2, -1);
      assert.equal(stack.pop(), name, `close ${name}`);
      continue;
    }
    if (raw.endsWith("/>")) continue;
    stack.push(raw.slice(1, -1).split(/\s/)[0] ?? "");
  }
  assert.deepEqual(stack, []);
  assert.equal(/&(?!(amp|lt|gt|quot|apos);)/.test(xml), false, "unescaped ampersand");
}

describe("X catalog feed", () => {
  it("lists all 23 live SKUs with the required fields", async () => {
    const live = await import("./assay-live");
    live.setAssayClockForTests(null);
    const items = xCatalogFeedItems();
    const xml = xCatalogFeedXml();
    const response = await (await import("../app/feeds/x-catalog.xml/route")).GET();
    assert.equal(items.length, 23);
    assert.equal(agentCatalogItems().length, 23);
    assert.equal(assaySkus().length, 23);
    assert.equal(itemBlocks(xml).length, 23);
    assert.equal(response.headers.get("Content-Type"), "application/xml; charset=utf-8");
    assert.equal(response.headers.get("Cache-Control"), "public, max-age=60");
    assertWellFormed(xml);
    assert.equal(await response.text(), xml);

    for (const item of items) {
      const row = xCatalogFeedRow(item);
      const block = itemBlocks(xml).find((entry) => tagValue(entry, "g:id") === item.sku);
      assert.ok(block, item.sku);
      assert.equal(catalogSkuInXFeed(item.sku), true, item.sku);
      assert.equal(row.title.length > 0, true, item.sku);
      assert.equal(row.description.length > 0, true, item.sku);
      assert.equal(row.description.includes("<"), false, item.sku);
      assert.equal(tagValue(block, "g:title"), xmlEscape(row.title), item.sku);
      assert.equal(tagValue(block, "g:description"), xmlEscape(row.description), item.sku);
      assert.equal(tagValue(block, "g:link"), item.url, item.sku);
      assert.equal(item.url.startsWith("https://xvaisle.com/"), true, item.sku);
      assert.equal(tagValue(block, "g:image_link"), item.image, item.sku);
      assert.equal(item.image.startsWith("https://"), true, item.sku);
      assert.equal(tagValue(block, "g:price"), `${item.price.toFixed(2)} USD`, item.sku);
      assert.match(tagValue(block, "g:price"), /^\d+\.\d{2} USD$/);
      assert.equal(tagValue(block, "g:availability"), item.availability === "InStock" ? "in_stock" : "out_of_stock", item.sku);
      assert.equal(tagValue(block, "g:brand"), xmlEscape(item.brand), item.sku);
      assert.equal(tagValue(block, "g:condition"), "new", item.sku);
      assert.equal(tagValue(block, "g:country"), "US", item.sku);
      assert.equal(block.includes("<g:price>0.00 USD</g:price>"), true, item.sku);
      if (item.gtin) {
        assert.equal(tagValue(block, "g:gtin"), item.gtin, item.sku);
        assert.equal(block.includes("<g:identifier_exists>"), false, item.sku);
      } else {
        assert.equal(block.includes("<g:gtin>"), false, item.sku);
        assert.equal(tagValue(block, "g:identifier_exists"), "no", item.sku);
      }
      assert.equal(block.includes("<g:mpn>"), false, item.sku);
    }
  });

  it("uses brand Anderson Teak for all 8 Anderson items", () => {
    const anderson = visibleAndersonSkus();
    assert.equal(anderson.length, 8);
    const xml = xCatalogFeedXml();
    for (const sku of anderson) {
      const item = catalogItemBySku(sku.sku);
      assert.ok(item, sku.sku);
      assert.equal(item.brand, "Anderson Teak", sku.sku);
      const block = itemBlocks(xml).find((entry) => tagValue(entry, "g:id") === sku.sku) ?? "";
      assert.equal(tagValue(block, "g:brand"), "Anderson Teak", sku.sku);
    }
  });

  it("keeps GTIN only where the catalog already has one", () => {
    const withGtin = agentCatalogItems().filter((item) => item.gtin);
    const withoutGtin = agentCatalogItems().filter((item) => !item.gtin);
    assert.equal(withGtin.length > 0, true);
    assert.equal(withoutGtin.length > 0, true);
    const xml = xCatalogFeedXml();
    for (const item of withGtin) {
      const block = itemBlocks(xml).find((entry) => tagValue(entry, "g:id") === item.sku) ?? "";
      assert.equal(tagValue(block, "g:gtin"), item.gtin, item.sku);
    }
    for (const item of withoutGtin) {
      const block = itemBlocks(xml).find((entry) => tagValue(entry, "g:id") === item.sku) ?? "";
      assert.equal(block.includes("<g:gtin>"), false, item.sku);
    }
  });

  it("drops an expired assay record from the feed", async () => {
    const live = await import("./assay-live");
    const cutoff = new Date("2027-01-11T00:00:00Z");
    live.setAssayClockForTests(cutoff);
    try {
      assert.equal(live.assayCheckoutPaused("KC-033", cutoff), true);
      assert.equal(catalogSkuInXFeed("KC-033", cutoff), false);
      const xml = xCatalogFeedXml(new Set(), [], cutoff);
      assert.equal(xml.includes("<g:id>KC-033</g:id>"), false);
      assert.equal(itemBlocks(xml).length < 23, true);
    } finally {
      live.setAssayClockForTests(null);
    }
  });

  it("escapes XML special characters and keeps descriptions non-empty", () => {
    const source = catalogItemBySku("KC-033");
    assert.ok(source);
    const dirty: AgentCatalogItem = {
      ...source,
      sku: "FEED-ESC",
      name: `Cart & Tray <Oak> "Set" 'A'`,
      summary: `Ships <b>today</b> & ready`,
    };
    const row = xCatalogFeedRow(dirty);
    assert.equal(row.title, `Cart & Tray "Set" 'A'`);
    assert.equal(row.description, "Ships today & ready");
    assert.equal(plainCatalogText(""), "");
    const xml = [
      `<?xml version="1.0" encoding="UTF-8"?>`,
      `<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">`,
      "  <channel>",
      "    <item>",
      `      <g:title>${xmlEscape(row.title)}</g:title>`,
      `      <g:description>${xmlEscape(row.description)}</g:description>`,
      "    </item>",
      "  </channel>",
      "</rss>",
    ].join("\n");
    assert.equal(xml.includes("Cart &amp; Tray &quot;Set&quot; &apos;A&apos;"), true);
    assert.equal(xml.includes("Ships today &amp; ready"), true);
    assertWellFormed(xml);
    const emptySummary = xCatalogFeedRow({ ...source, summary: "   " });
    assert.equal(emptySummary.description, source.name);
    assert.equal(emptySummary.description.length > 0, true);
  });

  it("stays allowed by robots and out of the sitemap", async () => {
    const published = robots();
    const rules = Array.isArray(published.rules) ? published.rules : [published.rules];
    for (const rule of rules) {
      const allow = Array.isArray(rule?.allow) ? rule.allow : rule?.allow ? [rule.allow] : [];
      const disallow = Array.isArray(rule?.disallow) ? rule.disallow : rule?.disallow ? [rule.disallow] : [];
      assert.equal(allow.includes("/"), true);
      assert.equal(disallow.includes("/feeds/"), false);
      assert.equal(disallow.includes("/feeds/x-catalog.xml"), false);
    }
    assert.equal(SITEMAP_PATHS.includes("/feeds/x-catalog.xml"), false);
    const { sitemapPagePaths } = await import("./sitemap-paths");
    assert.equal(sitemapPagePaths([{ length: 1 }]).includes("/feeds/x-catalog.xml"), false);
  });
});
