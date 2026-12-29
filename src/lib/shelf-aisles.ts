import { visibleAlpcourSkus } from "@/lib/alpcour";
import { visibleAmericanDogSkus } from "@/lib/american-dog";
import { visibleElaverixSkus } from "@/lib/elaverix";
import { visibleAndersonSkus } from "@/lib/anderson-teak";
import { AMAZON_AISLES, aisleCardArt, type AisleArt } from "@/lib/amazon-aisles";

export type ShelfAisleCard = {
  href: string;
  name: string;
  intro: string;
  art?: AisleArt;
};

/**
 * Base order for /shop and /aisles. Change this list to change both pages.
 * Empty aisles are not removed here; shelfAisleCards() moves them to the end.
 * Anderson Teak stays live at /aisles/anderson-teak and is featured on Home & Gifts,
 * not as its own aisle-grid tile.
 */
export const SHELF_AISLE_ORDER = [
  "home-and-gifts",
  "pets",
  "tech-desk",
  "auto-tools-gear",
  "events-party-crafts",
] as const;

export type ShelfAisleSlug = (typeof SHELF_AISLE_ORDER)[number];

/**
 * Visible products after Wait/Skip cards are left out of the aisle page.
 * - home-and-gifts: AmazonAisle.items plus all visible Anderson Teak SKUs
 * - pets: AmazonAisle.items plus the American Dog SKUs
 * - events-party-crafts: AmazonAisle.items plus the Elaverix SKUs
 * - auto-tools-gear: AmazonAisle.items plus the Alpcour SKUs
 * - every other slug: AmazonAisle.items in AMAZON_AISLES (src/lib/amazon-aisles.ts)
 * An aisle whose guide picks are all Wait or Skip counts as zero and sorts last.
 */
export function shelfItemCount(slug: string) {
  if (slug === "anderson-teak") return visibleAndersonSkus().length;
  if (slug === "home-and-gifts") {
    return (AMAZON_AISLES.find((aisle) => aisle.slug === slug)?.items.length ?? 0) + visibleAndersonSkus().length;
  }
  if (slug === "pets") {
    return (AMAZON_AISLES.find((aisle) => aisle.slug === slug)?.items.length ?? 0) + visibleAmericanDogSkus().length;
  }
  if (slug === "events-party-crafts") {
    return (AMAZON_AISLES.find((aisle) => aisle.slug === slug)?.items.length ?? 0) + visibleElaverixSkus().length;
  }
  if (slug === "auto-tools-gear") {
    return (AMAZON_AISLES.find((aisle) => aisle.slug === slug)?.items.length ?? 0) + visibleAlpcourSkus().length;
  }
  return AMAZON_AISLES.find((aisle) => aisle.slug === slug)?.items.length ?? 0;
}

/** Wait and Skip notes that stay in the data and are not rendered as cards. */
export function shelfHiddenCount(slug: string) {
  void slug;
  return 0;
}

/** Stocked aisles keep SHELF_AISLE_ORDER. Zero-item aisles move to the end and keep that same relative order. */
export function orderShelfSlugs(order: readonly string[] = SHELF_AISLE_ORDER, itemCount: (slug: string) => number = shelfItemCount) {
  const stocked: string[] = [];
  const empty: string[] = [];
  for (const slug of order) {
    if (itemCount(slug) > 0) stocked.push(slug);
    else empty.push(slug);
  }
  return [...stocked, ...empty];
}

function cardFor(slug: string): ShelfAisleCard {
  const aisle = AMAZON_AISLES.find((row) => row.slug === slug);
  return {
    href: `/aisles/${slug}`,
    name: aisle?.name ?? "",
    intro: aisle?.intro ?? "",
    art: aisle?.art ?? aisleCardArt(slug),
  };
}

/** The cards /shop and /aisles both render. */
export function shelfAisleCards(): readonly ShelfAisleCard[] {
  return orderShelfSlugs().map(cardFor);
}
