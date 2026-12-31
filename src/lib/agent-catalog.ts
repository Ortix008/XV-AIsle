/**
 * Single source for Sold-by-XV-AIsle catalog facts.
 * /catalog.json, /feeds/x-catalog.xml, /llms.txt, Product JSON-LD, and Verified Facts all read from here.
 * Future DIRECT_BRANDS can append through extraItems once a brand is verified.
 */

import {
  ANDERSON_SKUS,
  andersonProductPath,
  visibleAndersonSkus,
  type AndersonSku,
} from "./anderson-teak";
import {
  AMERICAN_DOG_BRAND,
  AMERICAN_DOG_DELIVERY_ESTIMATE,
  AMERICAN_DOG_FACTS_CHECKED_ON,
  AMERICAN_DOG_HANDLING_DAYS,
  AMERICAN_DOG_RETURNS_FACT,
  AMERICAN_DOG_SHIPS_FROM,
  AMERICAN_DOG_SHIPS_TO,
  AMERICAN_DOG_TRANSIT_DAYS,
  americanDogProductPath,
  isAmericanDogSku,
  visibleAmericanDogSkus,
  type AmericanDogSku,
} from "./american-dog";
import {
  ALPCOUR_BRAND,
  ALPCOUR_DELIVERY_ESTIMATE,
  ALPCOUR_FACTS_CHECKED_ON,
  ALPCOUR_HANDLING_DAYS,
  ALPCOUR_RETURNS_FACT,
  ALPCOUR_SHIPS_FROM,
  ALPCOUR_SHIPS_TO,
  ALPCOUR_TRANSIT_DAYS,
  alpcourProductPath,
  isAlpcourSku,
  visibleAlpcourSkus,
  type AlpcourSku,
} from "./alpcour";
import {
  ELAVERIX_BRAND,
  ELAVERIX_DELIVERY_ESTIMATE,
  ELAVERIX_FACTS_CHECKED_ON,
  ELAVERIX_HANDLING_DAYS,
  elaverixReturnsFact,
  ELAVERIX_SHIPS_TO,
  elaverixProductPath,
  isElaverixSku,
  visibleElaverixSkus,
  type ElaverixSku,
} from "./elaverix";
import { COMPANY_STORE } from "./company";
import { shopperMaySeePrice } from "./server/price-visibility";
import { shopperCardCharge } from "./server/stripe";
import { shopperSkuCheckoutRefused } from "./teak-buy";
import { LOWER_48_REGIONS } from "./teak-offer";
import { catalogAssayFields, catalogAssayKeyUrl } from "./assay-live";
import type { AssayLiveStatus } from "./assay-records";

export const CATALOG_ORIGIN = COMPANY_STORE;
export const CATALOG_CURRENCY = "USD";
export const CATALOG_FACTS_CHECKED_ON = "2026-12-21";
export const CATALOG_PRICE_CHECKED_ON = "2026-12-30";
export const CATALOG_RECALL_CHECKED_ON = "2026-12-04";
export const CATALOG_SHIPS_FROM_VERIFIED_ON = "2026-12-04";
export const CATALOG_SHIPS_FROM_SOURCE = "Anderson Teak product listing and US warehouse confirmation";
export const CATALOG_TRANSIT_DAYS = [3, 5] as const;
export const CATALOG_NOT_CONFIRMED = "Not confirmed yet";

export type CatalogAvailability = "InStock" | "OutOfStock";

export type AgentCatalogReturns = {
  window_days: number;
  method: "mail" | "photo by email, nothing to send back";
  customer_pays_return_shipping?: boolean;
  condition: string;
  refund: string;
  policy_url: string;
};

export type AgentCatalogItem = {
  sku: string;
  name: string;
  summary: string;
  url: string;
  image: string;
  price: number;
  priceCents: number;
  shipping_included: true;
  availability: CatalogAvailability;
  seller: "XV-AIsle";
  brand: string;
  ships_from: {
    country: "US";
    supplier: string;
    verified_on: string;
    source: string;
  };
  ships_to: string;
  handling_days: [number, number];
  transit_days: [number, number];
  returns: AgentCatalogReturns;
  recall_check?: { source: "CPSC"; checked_on: string };
  price_checked_on: string;
  gtin: string | null;
  manufacturedWood: boolean;
  material: string;
};

export type AgentCatalogDocument = {
  generated_at: string;
  currency: typeof CATALOG_CURRENCY;
  assayKeyUrl: string;
  items: Array<
    Omit<AgentCatalogItem, "priceCents" | "gtin" | "manufacturedWood" | "material"> & {
      gtin?: string;
      assayUrl?: string;
      assayStatus?: AssayLiveStatus;
      checkedAt?: string;
      expiresAt?: string;
    }
  >;
};

const RETURNS: AgentCatalogReturns = {
  window_days: 14,
  method: "mail",
  customer_pays_return_shipping: true,
  condition: "unassembled, original box",
  refund: "full item price",
  policy_url: "https://xvaisle.com/aisles/anderson-teak/returns",
};

const AMERICAN_DOG_RETURNS: AgentCatalogReturns = {
  window_days: 14,
  method: "mail",
  condition: "original packaging and box required",
  refund: "full item price",
  policy_url: "https://xvaisle.com/shop/returns",
};

const ALPCOUR_RETURNS: AgentCatalogReturns = {
  window_days: 14,
  method: "mail",
  customer_pays_return_shipping: true,
  condition: "unused and in the original packaging unless damaged, defective or wrong",
  refund: "full item price",
  policy_url: "https://xvaisle.com/shop/returns",
};

function elaverixCatalogReturns(sku: string): AgentCatalogReturns {
  return {
    window_days: 1,
    method: "photo by email, nothing to send back",
    condition: elaverixReturnsFact(sku),
    refund: "replacement, or a full refund if a replacement won't arrive in time",
    policy_url: "https://xvaisle.com/shop/returns",
  };
}

export function catalogMaterial(sku: Pick<AndersonSku, "manufacturedWood" | "specs" | "sku">) {
  if (sku.manufacturedWood) return "manufactured wood";
  if (/\bsolid teak\b/i.test(sku.specs)) return "solid teak";
  if (/\bteak\b/i.test(sku.specs)) return "teak";
  return CATALOG_NOT_CONFIRMED;
}

export function catalogSummary(sku: AndersonSku) {
  const material = catalogMaterial(sku);
  if (material === CATALOG_NOT_CONFIRMED) return sku.hook;
  return `${sku.hook} Material: ${material}.`;
}

function handlingDays(leadBusinessDays: number | null): [number, number] {
  const days = leadBusinessDays ?? 2;
  return [days, days];
}

/** Same buyable gate main used for Product JSON-LD, plus card payment readiness. */
export function catalogSkuBuyable(sku: { sku: string; shippingCents: number | null }) {
  if (sku.shippingCents == null) return false;
  if (!shopperMaySeePrice(sku.sku)) return false;
  if (shopperSkuCheckoutRefused({ productId: sku.sku })) return false;
  if (shopperCardCharge() == null) return false;
  return true;
}

function catalogAvailability(sku: { sku: string; shippingCents: number | null }, soldOutSkus: ReadonlySet<string>): CatalogAvailability {
  if (soldOutSkus.has(sku.sku)) return "OutOfStock";
  if (!catalogSkuBuyable(sku)) return "OutOfStock";
  return "InStock";
}

function andersonCatalogItem(sku: AndersonSku, soldOutSkus: ReadonlySet<string>): AgentCatalogItem {
  const path = andersonProductPath(sku.sku);
  return {
    sku: sku.sku,
    name: sku.name,
    summary: catalogSummary(sku),
    url: `${CATALOG_ORIGIN}${path}`,
    image: `${CATALOG_ORIGIN}${sku.image.src}`,
    price: sku.mapCents / 100,
    priceCents: sku.mapCents,
    shipping_included: true,
    availability: catalogAvailability(sku, soldOutSkus),
    seller: "XV-AIsle",
    brand: sku.manufacturedWood ? "Anderson" : "Anderson Teak",
    ships_from: {
      country: "US",
      supplier: "Anderson Teak",
      verified_on: CATALOG_SHIPS_FROM_VERIFIED_ON,
      source: CATALOG_SHIPS_FROM_SOURCE,
    },
    ships_to: "US (48 states)",
    handling_days: handlingDays(sku.leadBusinessDays),
    transit_days: [CATALOG_TRANSIT_DAYS[0], CATALOG_TRANSIT_DAYS[1]],
    returns: RETURNS,
    recall_check: { source: "CPSC", checked_on: CATALOG_RECALL_CHECKED_ON },
    price_checked_on: CATALOG_PRICE_CHECKED_ON,
    gtin: sku.upc.trim() ? sku.upc.trim() : null,
    manufacturedWood: sku.manufacturedWood,
    material: catalogMaterial(sku),
  };
}

function americanDogCatalogItem(sku: AmericanDogSku, soldOutSkus: ReadonlySet<string>): AgentCatalogItem {
  const path = americanDogProductPath(sku.sku);
  return {
    sku: sku.sku,
    name: sku.name,
    summary: sku.blurb,
    url: `${CATALOG_ORIGIN}${path}`,
    image: `${CATALOG_ORIGIN}${sku.image.src}`,
    price: sku.priceCents / 100,
    priceCents: sku.priceCents,
    shipping_included: true,
    availability: catalogAvailability(sku, soldOutSkus),
    seller: "XV-AIsle",
    brand: AMERICAN_DOG_BRAND,
    ships_from: {
      country: "US",
      supplier: AMERICAN_DOG_BRAND,
      verified_on: AMERICAN_DOG_FACTS_CHECKED_ON,
      source: "American Dog product listing and Denver, CO fulfillment confirmation",
    },
    ships_to: AMERICAN_DOG_SHIPS_TO,
    handling_days: [AMERICAN_DOG_HANDLING_DAYS[0], AMERICAN_DOG_HANDLING_DAYS[1]],
    transit_days: [AMERICAN_DOG_TRANSIT_DAYS[0], AMERICAN_DOG_TRANSIT_DAYS[1]],
    returns: AMERICAN_DOG_RETURNS,
    price_checked_on: CATALOG_PRICE_CHECKED_ON,
    gtin: null,
    manufacturedWood: false,
    material: "1680D Nylon Ballistic",
  };
}

function alpcourCatalogItem(sku: AlpcourSku, soldOutSkus: ReadonlySet<string>): AgentCatalogItem {
  const path = alpcourProductPath(sku.sku);
  return {
    sku: sku.sku,
    name: sku.name,
    summary: sku.blurb,
    url: `${CATALOG_ORIGIN}${path}`,
    image: `${CATALOG_ORIGIN}${sku.image.src}`,
    price: sku.priceCents / 100,
    priceCents: sku.priceCents,
    shipping_included: true,
    availability: catalogAvailability(sku, soldOutSkus),
    seller: "XV-AIsle",
    brand: ALPCOUR_BRAND,
    ships_from: {
      country: "US",
      supplier: ALPCOUR_BRAND,
      verified_on: ALPCOUR_FACTS_CHECKED_ON,
      source: "Alpcour product listing and Bridgeport, CT fulfillment confirmation",
    },
    ships_to: ALPCOUR_SHIPS_TO,
    handling_days: [ALPCOUR_HANDLING_DAYS[0], ALPCOUR_HANDLING_DAYS[1]],
    transit_days: [ALPCOUR_TRANSIT_DAYS[0], ALPCOUR_TRANSIT_DAYS[1]],
    returns: ALPCOUR_RETURNS,
    recall_check: { source: "CPSC", checked_on: ALPCOUR_FACTS_CHECKED_ON },
    price_checked_on: CATALOG_PRICE_CHECKED_ON,
    gtin: sku.sku === "APC-FSSABK" ? "850036463214" : "850036463085",
    manufacturedWood: false,
    material: sku.sku === "APC-FSSABK" ? "Oxford fabric" : "600D polyester",
  };
}

function elaverixCatalogItem(sku: ElaverixSku, soldOutSkus: ReadonlySet<string>): AgentCatalogItem {
  const path = elaverixProductPath(sku.sku);
  return {
    sku: sku.sku,
    name: sku.name,
    summary: sku.blurb,
    url: `${CATALOG_ORIGIN}${path}`,
    image: `${CATALOG_ORIGIN}${sku.image.src}`,
    price: sku.priceCents / 100,
    priceCents: sku.priceCents,
    shipping_included: true,
    availability: catalogAvailability(sku, soldOutSkus),
    seller: "XV-AIsle",
    brand: ELAVERIX_BRAND,
    ships_from: {
      country: "US",
      supplier: ELAVERIX_BRAND,
      verified_on: ELAVERIX_FACTS_CHECKED_ON,
      source: "Elaverix Party Studio product listing",
    },
    ships_to: ELAVERIX_SHIPS_TO,
    handling_days: [ELAVERIX_HANDLING_DAYS[0], ELAVERIX_HANDLING_DAYS[1]],
    transit_days: [0, 0],
    returns: elaverixCatalogReturns(sku.sku),
    price_checked_on: CATALOG_PRICE_CHECKED_ON,
    gtin: null,
    manufacturedWood: false,
    material: "cardstock",
  };
}

/** Live Sold-by-XV-AIsle rows. Anderson Teak, American Dog, Elaverix, and Alpcour; pass extraItems when DIRECT_BRANDS publish. */
export function agentCatalogItems(
  soldOutSkus: ReadonlySet<string> = new Set(),
  extraItems: readonly AgentCatalogItem[] = [],
): AgentCatalogItem[] {
  return [
    ...visibleAndersonSkus().map((sku) => andersonCatalogItem(sku, soldOutSkus)),
    ...visibleAmericanDogSkus().map((sku) => americanDogCatalogItem(sku, soldOutSkus)),
    ...visibleElaverixSkus().map((sku) => elaverixCatalogItem(sku, soldOutSkus)),
    ...visibleAlpcourSkus().map((sku) => alpcourCatalogItem(sku, soldOutSkus)),
    ...extraItems,
  ];
}

export function catalogItemBySku(
  sku: string,
  soldOutSkus: ReadonlySet<string> = new Set(),
  extraItems: readonly AgentCatalogItem[] = [],
) {
  return agentCatalogItems(soldOutSkus, extraItems).find((item) => item.sku === sku);
}

function publicCatalogItem(item: AgentCatalogItem) {
  const row: AgentCatalogDocument["items"][number] = {
    sku: item.sku,
    name: item.name,
    summary: item.summary,
    url: item.url,
    image: item.image,
    price: item.price,
    shipping_included: item.shipping_included,
    availability: item.availability,
    seller: item.seller,
    brand: item.brand,
    ships_from: item.ships_from,
    ships_to: item.ships_to,
    handling_days: item.handling_days,
    transit_days: item.transit_days,
    returns: item.returns,
    recall_check: item.recall_check,
    price_checked_on: item.price_checked_on,
  };
  if (item.gtin) row.gtin = item.gtin;
  if (!item.recall_check) delete row.recall_check;
  const assay = catalogAssayFields(item.sku);
  if (assay) {
    row.assayUrl = assay.assayUrl;
    row.assayStatus = assay.assayStatus;
    row.checkedAt = assay.checkedAt;
    row.expiresAt = assay.expiresAt;
  }
  return row;
}

export function agentCatalogDocument(
  generatedAt = new Date().toISOString(),
  soldOutSkus: ReadonlySet<string> = new Set(),
  extraItems: readonly AgentCatalogItem[] = [],
): AgentCatalogDocument {
  return {
    generated_at: generatedAt,
    currency: CATALOG_CURRENCY,
    assayKeyUrl: catalogAssayKeyUrl(),
    items: agentCatalogItems(soldOutSkus, extraItems).map(publicCatalogItem),
  };
}

export function catalogPriceLabel(item: AgentCatalogItem) {
  return `$${item.price.toFixed(2)}`;
}

export function catalogAvailabilityLabel(item: AgentCatalogItem) {
  return item.availability === "InStock" ? "In stock" : "Currently unavailable";
}

export function catalogDayRange(days: readonly [number, number]) {
  if (days[0] === days[1]) return `${days[0]}`;
  return `${days[0]} to ${days[1]}`;
}

export function catalogDeliveryEstimate(item: AgentCatalogItem) {
  const handling = catalogDayRange(item.handling_days);
  const transit = catalogDayRange(item.transit_days);
  const handlingUnit = item.handling_days[0] === 1 && item.handling_days[1] === 1 ? "business day" : "business days";
  return `Leaves the warehouse in about ${handling} ${handlingUnit}, then takes ${transit} business days to reach you.`;
}

export function catalogDisplayDate(isoDate: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return CATALOG_NOT_CONFIRMED;
  const months = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];
  const month = months[Number(match[2]) - 1];
  if (!month) return CATALOG_NOT_CONFIRMED;
  return `${month} ${Number(match[3])}, ${match[1]}`;
}

export function catalogReturnsLine() {
  return "14 days from delivery. Unassembled, in original box. Shopper pays return shipping.";
}

export function catalogRecallLine(item: AgentCatalogItem) {
  if (!item.recall_check?.checked_on) return CATALOG_NOT_CONFIRMED;
  return `No recalls found in CPSC records (checked ${catalogDisplayDate(item.recall_check.checked_on)}).`;
}

export type VerifiedFactsRow = { label: string; value: string; href?: string };

export function verifiedFactsRows(item: AgentCatalogItem): VerifiedFactsRow[] {
  if (isAmericanDogSku(item.sku)) {
    return [
      { label: "Price", value: `${catalogPriceLabel(item)} (Shipping is included in the price.)` },
      { label: "Availability", value: catalogAvailabilityLabel(item) },
      { label: "Sold by", value: "XV-AIsle" },
      { label: "Ships from", value: AMERICAN_DOG_SHIPS_FROM },
      { label: "Ships to", value: AMERICAN_DOG_SHIPS_TO },
      { label: "Delivery estimate", value: AMERICAN_DOG_DELIVERY_ESTIMATE },
      { label: "Returns", value: AMERICAN_DOG_RETURNS_FACT },
    ];
  }
  if (isAlpcourSku(item.sku)) {
    return [
      { label: "Price", value: `${catalogPriceLabel(item)} (Shipping is included in the price.)` },
      { label: "Availability", value: catalogAvailabilityLabel(item) },
      { label: "Sold by", value: "XV-AIsle" },
      { label: "Ships from", value: ALPCOUR_SHIPS_FROM },
      { label: "Ships to", value: ALPCOUR_SHIPS_TO },
      { label: "Delivery estimate", value: ALPCOUR_DELIVERY_ESTIMATE },
      { label: "Returns", value: ALPCOUR_RETURNS_FACT },
    ];
  }
  if (isElaverixSku(item.sku)) {
    return [
      { label: "Price", value: `${catalogPriceLabel(item)} (Shipping is included in the price.)` },
      { label: "Availability", value: catalogAvailabilityLabel(item) },
      { label: "Sold by", value: "XV-AIsle" },
      { label: "Made by", value: ELAVERIX_BRAND },
      { label: "Ships to", value: ELAVERIX_SHIPS_TO },
      { label: "Delivery estimate", value: ELAVERIX_DELIVERY_ESTIMATE },
      { label: "Returns", value: elaverixReturnsFact(item.sku) },
    ];
  }
  return [
    { label: "Price", value: `${catalogPriceLabel(item)} (Shipping is included in the price.)` },
    { label: "Availability", value: catalogAvailabilityLabel(item) },
    { label: "Sold by", value: "XV-AIsle" },
    { label: "Ships from", value: "Anderson Teak, US warehouse" },
    { label: "Ships to", value: "US addresses (48 contiguous states)" },
    { label: "Delivery estimate", value: catalogDeliveryEstimate(item) },
    {
      label: "Returns",
      value: catalogReturnsLine(),
      href: "/aisles/anderson-teak/returns",
    },
    { label: "Safety check", value: catalogRecallLine(item) },
    { label: "Facts checked on", value: catalogDisplayDate(item.price_checked_on) },
  ];
}

export function catalogProductJsonLd(item: AgentCatalogItem, pricesOn = true) {
  const product: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: item.name,
    sku: item.sku,
    image: item.image,
    description: item.summary,
    brand: { "@type": "Brand", name: item.brand },
    url: item.url,
  };
  if (item.gtin) product.gtin = item.gtin;
  if (!pricesOn) return product;
  product.offers = {
    "@type": "Offer",
    url: item.url,
    priceCurrency: CATALOG_CURRENCY,
    price: item.price.toFixed(2),
    availability: item.availability === "InStock" ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
    itemCondition: "https://schema.org/NewCondition",
    seller: { "@type": "Organization", name: "XV-AIsle" },
    shippingDetails: {
      "@type": "OfferShippingDetails",
      shippingRate: { "@type": "MonetaryAmount", value: "0", currency: "USD" },
      shippingDestination: isAmericanDogSku(item.sku) || isElaverixSku(item.sku)
        ? {
            "@type": "DefinedRegion",
            addressCountry: "US",
          }
        : {
            "@type": "DefinedRegion",
            addressCountry: "US",
            addressRegion: isAlpcourSku(item.sku) ? [...LOWER_48_REGIONS, "DC"] : [...LOWER_48_REGIONS],
          },
      deliveryTime: {
        "@type": "ShippingDeliveryTime",
        handlingTime: {
          "@type": "QuantitativeValue",
          minValue: item.handling_days[0],
          maxValue: item.handling_days[1],
          unitCode: "DAY",
        },
        transitTime: {
          "@type": "QuantitativeValue",
          minValue: item.transit_days[0],
          maxValue: item.transit_days[1],
          unitCode: "DAY",
        },
      },
    },
    hasMerchantReturnPolicy: {
      "@type": "MerchantReturnPolicy",
      applicableCountry: "US",
      returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
      merchantReturnDays: item.returns.window_days,
      ...(item.returns.method === "mail" ? { returnMethod: "https://schema.org/ReturnByMail" } : {}),
      ...(item.returns.customer_pays_return_shipping
        ? { returnFees: "https://schema.org/ReturnFeesCustomerResponsibility" }
        : {}),
      merchantReturnLink: item.returns.policy_url,
    },
  };
  return product;
}

export function catalogBreadcrumbJsonLd(item: AgentCatalogItem) {
  if (isAmericanDogSku(item.sku)) {
    return {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: `${CATALOG_ORIGIN}/` },
        { "@type": "ListItem", position: 2, name: "Shop", item: `${CATALOG_ORIGIN}/shop` },
        { "@type": "ListItem", position: 3, name: "Pets", item: `${CATALOG_ORIGIN}/aisles/pets` },
        { "@type": "ListItem", position: 4, name: item.name, item: item.url },
      ],
    };
  }
  if (isElaverixSku(item.sku)) {
    return {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: `${CATALOG_ORIGIN}/` },
        { "@type": "ListItem", position: 2, name: "Shop", item: `${CATALOG_ORIGIN}/shop` },
        { "@type": "ListItem", position: 3, name: "Events, Party & Crafts", item: `${CATALOG_ORIGIN}/aisles/events-party-crafts` },
        { "@type": "ListItem", position: 4, name: item.name, item: item.url },
      ],
    };
  }
  if (isAlpcourSku(item.sku)) {
    return {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: `${CATALOG_ORIGIN}/` },
        { "@type": "ListItem", position: 2, name: "Shop", item: `${CATALOG_ORIGIN}/shop` },
        { "@type": "ListItem", position: 3, name: "Auto, Tools & Gear", item: `${CATALOG_ORIGIN}/aisles/auto-tools-gear` },
        { "@type": "ListItem", position: 4, name: item.name, item: item.url },
      ],
    };
  }
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${CATALOG_ORIGIN}/` },
      { "@type": "ListItem", position: 2, name: "Aisles", item: `${CATALOG_ORIGIN}/aisles` },
      { "@type": "ListItem", position: 3, name: "Anderson Teak", item: `${CATALOG_ORIGIN}/aisles/anderson-teak` },
      { "@type": "ListItem", position: 4, name: item.name, item: item.url },
    ],
  };
}

export function catalogProductGraph(item: AgentCatalogItem, pricesOn = true) {
  return [catalogProductJsonLd(item, pricesOn), catalogBreadcrumbJsonLd(item)];
}

export function catalogLlmsSkuLine(item: AgentCatalogItem) {
  return `- [${item.name}](${item.url}): ${item.summary}`;
}

export function catalogLlmsSection(items: readonly AgentCatalogItem[] = agentCatalogItems()) {
  const lines = [
    "## Machine-readable catalog",
    "",
    `- [catalog.json](${CATALOG_ORIGIN}/catalog.json): Machine-readable facts for items sold directly by XV-AIsle.`,
    "",
    "## Products sold directly by XV-AIsle (US shipping included in the price)",
    "",
    `- [Anderson Teak](${CATALOG_ORIGIN}/aisles/anderson-teak): Tables, carts, and patio pieces sold by XV-AIsle and shipped from Anderson Teak's US warehouse.`,
  ];
  for (const item of items.filter((row) => !isAmericanDogSku(row.sku) && !isElaverixSku(row.sku) && !isAlpcourSku(row.sku))) {
    lines.push(catalogLlmsSkuLine(item));
  }
  lines.push("");
  lines.push(
    `- [American Dog](${CATALOG_ORIGIN}/aisles/pets): Dog beds and crate pads sold by XV-AIsle and shipped from American Dog in Denver, CO.`,
  );
  for (const item of items.filter((row) => isAmericanDogSku(row.sku))) lines.push(catalogLlmsSkuLine(item));
  lines.push("");
  lines.push(
    `- [Elaverix Party Studio](${CATALOG_ORIGIN}/aisles/events-party-crafts): Handmade cake toppers and party pieces sold by XV-AIsle.`,
  );
  for (const item of items.filter((row) => isElaverixSku(row.sku))) lines.push(catalogLlmsSkuLine(item));
  lines.push("");
  lines.push(
    `- [Alpcour](${CATALOG_ORIGIN}/aisles/auto-tools-gear): Stadium seats sold by XV-AIsle and shipped from Bridgeport, CT.`,
  );
  for (const item of items.filter((row) => isAlpcourSku(row.sku))) lines.push(catalogLlmsSkuLine(item));
  lines.push("");
  lines.push("## Store policies and company pages");
  lines.push("");
  lines.push(`- [About XV-AIsle](${CATALOG_ORIGIN}/about): US business identity and how the shop is run.`);
  lines.push(`- [Sell with XV-AIsle](${CATALOG_ORIGIN}/sellers): How US brands can partner with XV-AIsle.`);
  lines.push(`- [Shipping](${CATALOG_ORIGIN}/shop/shipping): US shipping windows, tracking, and late orders.`);
  lines.push(`- [Returns](${CATALOG_ORIGIN}/shop/returns): How to start a return within 14 days of delivery.`);
  lines.push(`- [Anderson Teak returns](${CATALOG_ORIGIN}/aisles/anderson-teak/returns): Return rules for Anderson Teak items sold by XV-AIsle.`);
  lines.push(`- [Terms](${CATALOG_ORIGIN}/shop/terms): Terms for partner-link aisles and orders placed on xvaisle.com.`);
  lines.push(`- [For AI shopping assistants](${CATALOG_ORIGIN}/agents): How assistants can browse, and where purchases finish.`);
  return lines;
}

/** Hidden SKUs stay out of the public catalog even if a caller asks by id. */
export function catalogHasSku(sku: string) {
  return Boolean(
    ANDERSON_SKUS.find((row) => row.sku === sku && row.visible) ||
      isAmericanDogSku(sku) ||
      isElaverixSku(sku) ||
      isAlpcourSku(sku),
  );
}
