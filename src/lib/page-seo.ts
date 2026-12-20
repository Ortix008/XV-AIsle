import type { Metadata } from "next";
import { AMAZON_SITE_ORIGIN } from "@/lib/amazon-aisles";
import { HOLIDAY_GUIDE_PICKS, KITCHEN_GUIDE_PICKS, visibleGuidePicks, type GuidePick } from "@/lib/aisle-pages";
import { andersonProductPath, kitchenAndersonSkus } from "@/lib/anderson-teak";
import { publicSiteUrl } from "@/lib/config/env";
import { shareCardMetadata } from "@/lib/share-card";

export const HOME_TITLE = "Everyday Home Goods and Teak Furniture · XV-AIsle";
export const HOME_DESCRIPTION =
  "Anderson Teak tables and kitchen carts sold by XV-AIsle, plus handpicked everyday goods for your home, kitchen, car and pets. A US Trend Market.";

export const HOLIDAY_H1 = "Holiday picks for a full table.";
export const KITCHEN_H1 = "Kitchen picks for everyday meals.";

const AISLE_SEO: Record<string, { title: string; description: string }> = {
  "anderson-teak": {
    title: "Anderson Teak Tables and Kitchen Carts · XV-AIsle",
    description:
      "Anderson Teak tables and kitchen carts sold by XV-AIsle, picked for the patio, the kitchen and the people you gather with.",
  },
  holiday: {
    title: "Holiday Dinnerware and Gift Wrap Storage · XV-AIsle",
    description: "Handpicked dinnerware for a full table, plus organizers for gift wrap and ornaments.",
  },
  kitchen: {
    title: "Cast Iron, Prep Tools and Kitchen Storage · XV-AIsle",
    description: "Handpicked cast iron, prep tools and storage for the meals your family makes every day.",
  },
  car: {
    title: "Car Accessories for the Road Ahead · XV-AIsle",
    description: "Handpicked gear for your car and the road ahead.",
  },
  pets: {
    title: "Everyday Pet Supplies · XV-AIsle",
    description: "Handpicked everyday supplies for the furry members of the family.",
  },
  "on-the-go": {
    title: "Tumblers and Travel Mugs · XV-AIsle",
    description: "Handpicked tumblers and travel mugs for the commute, the car and the long day ahead.",
  },
  "home-and-cozy": {
    title: "Throws and Pillow Covers for a Cozy Home · XV-AIsle",
    description: "Handpicked throws and pillow covers for movie nights and lazy Sundays.",
  },
  electronics: {
    title: "Everyday Tech for Home and Work · XV-AIsle",
    description: "Handpicked tech for home, work and everything in between.",
  },
  "beauty-and-self-care": {
    title: "Beauty and Self-Care Picks · XV-AIsle",
    description: "Handpicked everyday care for your routine.",
  },
  "fitness-and-outdoors": {
    title: "Fitness and Outdoor Gear · XV-AIsle",
    description: "Handpicked gear for workouts, walks and weekends outside.",
  },
  "tools-and-diy": {
    title: "Tools for Projects Around the House · XV-AIsle",
    description: "Handpicked tools for projects around the house.",
  },
  "office-and-desk": {
    title: "Office and Desk Picks for a Smoother Workday · XV-AIsle",
    description: "Handpicked gear for a tidy desk and a smoother workday.",
  },
  "games-and-hobbies": {
    title: "Games and Hobbies for Family Nights · XV-AIsle",
    description: "Handpicked games and hobby gear for family nights and slow weekends.",
  },
};

export function aisleSeo(slug: string) {
  return AISLE_SEO[slug];
}

/** Absolute public URL. Localhost in PUBLIC_SITE_URL is ignored, so this stays on the public origin. */
export function canonicalUrl(path: string) {
  if (path === "/") return `${publicSiteUrl()}/`;
  return `${publicSiteUrl()}${path.startsWith("/") ? path : `/${path}`}`;
}

/** Meta, Open Graph and Twitter descriptions stay on one line. Share images stay on the card. */
export function describedMetadata(description: string, title?: string, canonical?: string): Metadata {
  const share = shareCardMetadata();
  return {
    ...(title ? { title } : {}),
    description,
    ...(canonical ? { alternates: { canonical } } : {}),
    openGraph: {
      ...share.openGraph,
      description,
      ...(title ? { title } : {}),
      ...(canonical ? { url: canonical } : {}),
    },
    twitter: {
      ...share.twitter,
      description,
      ...(title ? { title } : {}),
    },
  };
}

export function homeMetadata(): Metadata {
  return describedMetadata(HOME_DESCRIPTION, HOME_TITLE, canonicalUrl("/"));
}

export function homeJsonLd() {
  const origin = AMAZON_SITE_ORIGIN;
  return [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: "XV-AIsle",
      url: origin,
      logo: `${origin}/xv-aisle-logo.svg`,
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: "XV-AIsle",
      url: origin,
    },
  ];
}

function listedItems(picks: readonly GuidePick[], extra: { name: string; url: string }[] = []) {
  return [
    ...picks.map((pick) => ({ name: pick.name, url: pick.href })),
    ...extra,
  ];
}

export function guideCollectionItems(slug: "holiday" | "kitchen") {
  if (slug === "holiday") return listedItems(visibleGuidePicks(HOLIDAY_GUIDE_PICKS));
  return listedItems(
    visibleGuidePicks(KITCHEN_GUIDE_PICKS),
    kitchenAndersonSkus().map((sku) => ({
      name: sku.name,
      url: canonicalUrl(andersonProductPath(sku.sku)),
    })),
  );
}

/** Collection page structured data. Names and URLs only. */
export function collectionPageJsonLd(slug: "holiday" | "kitchen") {
  const seo = AISLE_SEO[slug];
  const items = guideCollectionItems(slug);
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: slug === "holiday" ? HOLIDAY_H1 : KITCHEN_H1,
    url: canonicalUrl(`/aisles/${slug}`),
    description: seo?.description,
    mainEntity: {
      "@type": "ItemList",
      itemListElement: items.map((item, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: item.name,
        url: item.url,
      })),
    },
  };
}
