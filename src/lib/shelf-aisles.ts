import { ANDERSON_BAND_HEADING, ANDERSON_BAND_INTRO, kitchenAndersonSkus, visibleAndersonSkus } from "@/lib/anderson-teak";
import { HOLIDAY_GUIDE_PICKS, KITCHEN_GUIDE_PICKS, visibleGuidePicks, type GuidePick } from "@/lib/aisle-pages";
import {
  AMAZON_AISLES,
  HOME_AND_GIFTS_AMAZON_PICKS,
  aisleCardArt,
  type AisleArt,
} from "@/lib/amazon-aisles";
import { nightWorldBySlug } from "@/lib/night-worlds";

export type ShelfAisleCard = {
  href: string;
  name: string;
  intro: string;
  art?: AisleArt;
};

/**
 * Base order for /shop and /aisles. Change this list to change both pages.
 * Pinned seven, then the other existing aisles A–Z by their published names.
 * Empty aisles are not removed here; shelfAisleCards() moves them to the end.
 */
export const SHELF_AISLE_ORDER = [
  "anderson-teak",
  "home-and-gifts",
  "kitchen",
  "holiday",
  "car",
  "pets",
  "tickets-and-events",
  "beauty-and-self-care",
  "electronics",
  "fitness-and-outdoors",
  "games-and-hobbies",
  "home-and-cozy",
  "office-and-desk",
  "on-the-go",
  "tools-and-diy",
] as const;

export type ShelfAisleSlug = (typeof SHELF_AISLE_ORDER)[number];

function guideSource(slug: string): readonly GuidePick[] | null {
  if (slug === "kitchen") return KITCHEN_GUIDE_PICKS;
  if (slug === "holiday") return HOLIDAY_GUIDE_PICKS;
  return null;
}

/**
 * Visible products after Wait/Skip cards are left out of the aisle page.
 * - kitchen / holiday: visibleGuidePicks() on the guide notes in src/lib/aisle-pages.ts.
 *   Kitchen also counts kitchenAndersonSkus() (own shelf) in src/lib/anderson-teak.ts.
 * - anderson-teak: visibleAndersonSkus() in src/lib/anderson-teak.ts
 * - home-and-gifts: HOME_AND_GIFTS_AMAZON_PICKS in src/lib/amazon-aisles.ts
 * - every other slug: AmazonAisle.items in AMAZON_AISLES (src/lib/amazon-aisles.ts)
 * An aisle whose guide picks are all Wait or Skip counts as zero and sorts last.
 */
export function shelfItemCount(slug: string) {
  const notes = guideSource(slug);
  if (notes) {
    const own = slug === "kitchen" ? kitchenAndersonSkus().length : 0;
    return visibleGuidePicks(notes).length + own;
  }
  if (slug === "anderson-teak") return visibleAndersonSkus().length;
  if (slug === "home-and-gifts") return HOME_AND_GIFTS_AMAZON_PICKS.length;
  return AMAZON_AISLES.find((aisle) => aisle.slug === slug)?.items.length ?? 0;
}

/** Wait and Skip notes that stay in the data and are not rendered as cards. */
export function shelfHiddenCount(slug: string) {
  const notes = guideSource(slug);
  if (!notes) return 0;
  return notes.filter((pick) => pick.verdict !== "Buy").length;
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
  if (slug === "anderson-teak") {
    return {
      href: "/aisles/anderson-teak",
      name: ANDERSON_BAND_HEADING,
      intro: ANDERSON_BAND_INTRO,
      art: aisleCardArt("anderson-teak"),
    };
  }
  if (slug === "home-and-gifts") {
    const gifts = nightWorldBySlug("home-and-gifts");
    return {
      href: "/shop?aisle=home-and-gifts",
      name: gifts?.title ?? "",
      intro: gifts?.story ?? "",
      art: aisleCardArt("home-and-gifts"),
    };
  }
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
