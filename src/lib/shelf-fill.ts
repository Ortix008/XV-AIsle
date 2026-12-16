import "server-only";
import shelfFillData from "../../data/shelf-fill-2026-12-15.json";
import type { ShopperShelfCard } from "@/components/shelf-fill-cards";

export const SHELF_FILL_SOURCE = shelfFillData;

export const PRICE_COMING_SOON = "Price coming soon";

export const PULLED_ASIN = "B08R6KMBQT";

/** POD and dropship rows stay in the data file. Shoppers see them only when this is on. */
export const SHOW_SUPPLIER_ROWS = false;

export type ShelfFillType = "amazon" | "pod" | "dropship";

export type ShelfFillRow = {
  aisle: string;
  aisleName: string;
  type: ShelfFillType;
  sourceType: string;
  title: string;
  url: string;
  asin?: string;
  imageUrl: null;
  priceDisplay: string;
  paidLink: boolean;
  priceLive: false;
};

const rows = shelfFillData.rows as ShelfFillRow[];

export const SHELF_FILL_ROWS: readonly ShelfFillRow[] = rows;

export function shelfRowsForAisle(slug: string) {
  return SHELF_FILL_ROWS.filter((row) => row.aisle === slug);
}

/** Own, dropship, and POD rows in Dan's order, then Amazon rows in Dan's order. */
export function shelfDisplayOrder(slug: string) {
  const aisleRows = shelfRowsForAisle(slug);
  return [
    ...aisleRows.filter((row) => row.type !== "amazon"),
    ...aisleRows.filter((row) => row.type === "amazon"),
  ];
}

/** Own, dropship, and POD rows in Dan's order. Amazon rows are not in this list. */
export function shelfNonAmazon(slug: string) {
  return shelfDisplayOrder(slug).filter((row) => row.type !== "amazon");
}

export function shelfAmazonRows(slug: string) {
  return shelfRowsForAisle(slug).filter((row) => row.type === "amazon");
}

/** Amazon rows always. Supplier rows only when SHOW_SUPPLIER_ROWS is on. */
export function shopperShelfRows(slug: string) {
  const ordered = shelfDisplayOrder(slug);
  if (SHOW_SUPPLIER_ROWS) return ordered;
  return ordered.filter((row) => row.type === "amazon");
}

export function shopperShelfNonAmazon(slug: string) {
  if (!SHOW_SUPPLIER_ROWS) return [];
  return shelfNonAmazon(slug);
}

/** Cards a shopper may see. Supplier hrefs stay out while SHOW_SUPPLIER_ROWS is off. */
export function shopperShelfCards(slug: string): ShopperShelfCard[] {
  return shopperShelfRows(slug).flatMap((row): ShopperShelfCard[] => {
    if (row.type === "amazon" && row.asin) {
      return [{ key: `amazon:${row.asin}`, title: row.title, asin: row.asin }];
    }
    if (!SHOW_SUPPLIER_ROWS) return [];
    return [{ key: `${row.type}:${row.url}`, title: row.title, href: row.url }];
  });
}

export function nonAmazonBeforeAmazon(slug: string) {
  const aisleRows = shelfDisplayOrder(slug);
  const amazonAt = aisleRows.findIndex((row) => row.type === "amazon");
  if (amazonAt < 0) return true;
  return aisleRows.slice(amazonAt).every((row) => row.type === "amazon");
}
