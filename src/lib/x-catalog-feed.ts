/**
 * X Ads Shopping Manager scheduled feed.
 * Rows come from the same catalog helpers as /catalog.json.
 * A SKU stays in the feed only while checkout would accept it and its assay record is live.
 */

import { agentCatalogItems, CATALOG_ORIGIN, type AgentCatalogItem } from "./agent-catalog";
import { assayCheckoutPaused } from "./assay-live";
import { assayRecordBySku } from "./assay-records";
import { shopperSkuCheckoutRefused } from "./teak-buy";

export const X_CATALOG_FEED_PATH = "/feeds/x-catalog.xml";
export const X_CATALOG_FEED_CONTENT_TYPE = "application/xml; charset=utf-8";
export const X_CATALOG_FEED_CACHE_CONTROL = "public, max-age=60";
export const X_CATALOG_NS = "http://base.google.com/ns/1.0";

export type XCatalogFeedItem = {
  id: string;
  title: string;
  description: string;
  link: string;
  image_link: string;
  price: string;
  availability: "in_stock" | "out_of_stock";
  brand: string;
  condition: "new";
  gtin?: string;
  identifier_exists?: "no";
};

/** Same live assay gate checkout uses: expired, drifted, or paused SKUs are out. */
export function catalogSkuAssayLive(sku: string, now?: Date) {
  if (!assayRecordBySku(sku)) return false;
  return !assayCheckoutPaused(sku, now);
}

/** Purchasable under the checkout gate, with a live assay record. */
export function catalogSkuInXFeed(sku: string, now?: Date) {
  if (!catalogSkuAssayLive(sku, now)) return false;
  if (shopperSkuCheckoutRefused({ productId: sku })) return false;
  return true;
}

export function xCatalogFeedItems(
  soldOutSkus: ReadonlySet<string> = new Set(),
  extraItems: readonly AgentCatalogItem[] = [],
  now?: Date,
): AgentCatalogItem[] {
  return agentCatalogItems(soldOutSkus, extraItems).filter((item) => catalogSkuInXFeed(item.sku, now));
}

export function xmlEscape(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function plainCatalogText(value: string) {
  return value
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function xCatalogPrice(amount: number) {
  return `${amount.toFixed(2)} USD`;
}

export function xCatalogAvailability(item: AgentCatalogItem): XCatalogFeedItem["availability"] {
  return item.availability === "InStock" ? "in_stock" : "out_of_stock";
}

export function xCatalogFeedRow(item: AgentCatalogItem): XCatalogFeedItem {
  const title = plainCatalogText(item.name);
  const description = plainCatalogText(item.summary) || title;
  const row: XCatalogFeedItem = {
    id: item.sku,
    title,
    description,
    link: item.url,
    image_link: item.image,
    price: xCatalogPrice(item.price),
    availability: xCatalogAvailability(item),
    brand: plainCatalogText(item.brand),
    condition: "new",
  };
  if (item.gtin) row.gtin = item.gtin;
  else row.identifier_exists = "no";
  return row;
}

function xmlTag(name: string, value: string) {
  return `<${name}>${xmlEscape(value)}</${name}>`;
}

function renderItem(row: XCatalogFeedItem) {
  const lines = [
    "    <item>",
    `      ${xmlTag("g:id", row.id)}`,
    `      ${xmlTag("g:title", row.title)}`,
    `      ${xmlTag("g:description", row.description)}`,
    `      ${xmlTag("g:link", row.link)}`,
    `      ${xmlTag("g:image_link", row.image_link)}`,
    `      ${xmlTag("g:price", row.price)}`,
    `      ${xmlTag("g:availability", row.availability)}`,
    `      ${xmlTag("g:brand", row.brand)}`,
    `      ${xmlTag("g:condition", row.condition)}`,
  ];
  if (row.gtin) lines.push(`      ${xmlTag("g:gtin", row.gtin)}`);
  if (row.identifier_exists) lines.push(`      ${xmlTag("g:identifier_exists", row.identifier_exists)}`);
  lines.push("      <g:shipping>");
  lines.push(`        ${xmlTag("g:country", "US")}`);
  lines.push(`        ${xmlTag("g:price", "0.00 USD")}`);
  lines.push("      </g:shipping>");
  lines.push("    </item>");
  return lines.join("\n");
}

export function xCatalogFeedXml(
  soldOutSkus: ReadonlySet<string> = new Set(),
  extraItems: readonly AgentCatalogItem[] = [],
  now?: Date,
) {
  const items = xCatalogFeedItems(soldOutSkus, extraItems, now).map(xCatalogFeedRow);
  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<rss version="2.0" xmlns:g="${X_CATALOG_NS}">`,
    "  <channel>",
    `    ${xmlTag("title", "XV-AIsle")}`,
    `    ${xmlTag("link", CATALOG_ORIGIN)}`,
    `    ${xmlTag("description", "Products sold by XV-AIsle. Shipping is included in the price.")}`,
    ...items.map(renderItem),
    "  </channel>",
    "</rss>",
    "",
  ].join("\n");
}

export function xCatalogFeedResponse(
  soldOutSkus: ReadonlySet<string> = new Set(),
  extraItems: readonly AgentCatalogItem[] = [],
  now?: Date,
) {
  return new Response(xCatalogFeedXml(soldOutSkus, extraItems, now), {
    headers: {
      "Content-Type": X_CATALOG_FEED_CONTENT_TYPE,
      "Cache-Control": X_CATALOG_FEED_CACHE_CONTROL,
    },
  });
}
