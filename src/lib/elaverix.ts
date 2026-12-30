/**
 * Elaverix Party Studio shelf. Shopper-facing facts only.
 * Cost and wholesale figures are never stored here.
 */

import { addBusinessDaysSkipping, formatISODate, newYorkStamp, storeHolidays } from "./business-days";
import { ELAVERIX_SKU_IDS, isElaverixSku } from "./elaverix-ids";

export { ELAVERIX_SKU_IDS, isElaverixSku };

export const ELAVERIX_BRAND = "Elaverix Party Studio";
export const ELAVERIX_AISLE = "events-party-crafts";

export const ELAVERIX_SHIPPING_LINE = "Shipping is included in the price.";

export const ELAVERIX_DELIVERY_ESTIMATE =
  "Made to order in 5 to 7 business days by Elaverix Party Studio.";

export const ELAVERIX_LEAD_RUSH_LINE =
  "Made to order in 5 to 7 business days by Elaverix Party Studio. Need it sooner? With optional rush (+$25.99), it's made in 3 business days, plus shipping time.";

export const ELAVERIX_MAKER_LINE = "Made by Elaverix Party Studio";

export const ELAVERIX_RETURNS_BASE =
  "Damaged or wrong items only. Send a photo within 24 hours of delivery confirmation and nothing needs to be mailed back.";

const ELAVERIX_RETURNS_NAME_AGE =
  "If we get the name or age wrong, we'll send a corrected piece to swap on. A damaged topper is replaced.";
const ELAVERIX_RETURNS_AGE =
  "If we get the age wrong, we'll send a corrected piece to swap on. A damaged topper is replaced.";
const ELAVERIX_RETURNS_REPLACE = "A damaged or wrong item is replaced.";
const ELAVERIX_RETURNS_LATE = "If a replacement won't arrive in time, we'll refund you in full.";

/** Per-SKU Elaverix returns text used on specs, facts, assay, and catalog. */
export function elaverixReturnsText(sku: string) {
  switch (sku) {
    case "EL-HC-CAKE":
    case "EL-LD-GIRL":
    case "EL-LD-BOY":
    case "EL-HC-BUNDLE":
      return `${ELAVERIX_RETURNS_BASE} ${ELAVERIX_RETURNS_NAME_AGE} ${ELAVERIX_RETURNS_LATE}`;
    case "EL-LP-CAKE":
      return `${ELAVERIX_RETURNS_BASE} ${ELAVERIX_RETURNS_AGE} ${ELAVERIX_RETURNS_LATE}`;
    case "EL-HC-CUP":
    case "EL-HC-GABLE":
      return `${ELAVERIX_RETURNS_BASE} ${ELAVERIX_RETURNS_REPLACE} ${ELAVERIX_RETURNS_LATE}`;
    default:
      return `${ELAVERIX_RETURNS_BASE} ${ELAVERIX_RETURNS_LATE}`;
  }
}

/** Product page, receipt, and order summary. {SUPPORT_EMAIL} is filled at render time. */
export function elaverixReturnsShopperLine(sku: string) {
  return `${elaverixReturnsText(sku)} Email {SUPPORT_EMAIL} with your order number.`;
}

export const ELAVERIX_PERSONALIZATION_REMINDER =
  "Type your wording exactly as you want it to appear. We copy your spelling and capitalization as entered, so please double-check before checkout.";

export const ELAVERIX_PERSONALIZATION_ERROR = "Add the name and age for this piece (up to 30 characters).";

export const ELAVERIX_PERSONALIZATION_PLACEHOLDER = "e.g. Leo, 1";

export const ELAVERIX_RUSH_LABEL =
  "Optional rush (+$25.99): made in 3 business days, plus shipping time.";
export const ELAVERIX_RUSH_ASSAY_APPEND =
  " Optional rush (+$25.99): made in 3 business days, plus shipping time.";
export const ELAVERIX_RUSH_BUSINESS_DAYS = 3;

/** Receipt and order summary shipping line for a stored rush order. */
export function elaverixRushShipLine(paidAt: number | null | undefined) {
  if (paidAt == null || !Number.isFinite(paidAt)) {
    return "Rush order ships by Unknown. Delivery takes additional shipping time. Tracking emailed when it ships.";
  }
  const stamp = newYorkStamp(addBusinessDaysSkipping(paidAt, ELAVERIX_RUSH_BUSINESS_DAYS, storeHolidays()));
  return `Rush order ships by ${formatISODate(stamp)}. Delivery takes additional shipping time. Tracking emailed when it ships.`;
}
export const ELAVERIX_RUSH_LINE_NAME = "Rush order";
export const ELAVERIX_RUSH_CENTS = 2599;
export const ELAVERIX_RUSH_SETTING = "elaverix_rush_enabled";

export const ELAVERIX_SOLD_BY = "XV-AIsle";
export const ELAVERIX_SELLER_LINE = "Sold by XV-AIsle";
export const ELAVERIX_SHIPS_TO = "US addresses only";
export function elaverixReturnsFact(sku: string) {
  return elaverixReturnsText(sku);
}

export const ELAVERIX_CHECKOUT_CLOSED_LINE =
  "We're not taking orders yet, but we're happy to help in the meantime. Email us at {SUPPORT_EMAIL}.";

export const ELAVERIX_HANDLING_DAYS = [5, 7] as const;
export const ELAVERIX_FACTS_CHECKED_ON = "2026-12-23";

export type ElaverixPersonalization = "none" | "name_age" | "age";

export type ElaverixSku = {
  sku: string;
  visible: boolean;
  name: string;
  shortTitle: string;
  priceCents: number;
  shippingCents: 0;
  blurb: string;
  description: string;
  specs: readonly string[];
  personalization: ElaverixPersonalization;
  personalizationLabel: string | null;
  personalizationHelper: string | null;
  rushEligible: boolean;
  image: { src: string; width: 1000; height: 1000; alt: string };
};

const LEAD_SPEC =
  "Lead time & rush: Made to order in 5 to 7 business days; optional rush (+$25.99): made in 3 business days, plus shipping time.";

const LEAD_SPEC_NO_RUSH = "Lead time: Made to order in 5 to 7 business days.";

const PUMPKIN_CARE_SPEC =
  "Care, lead time & rush: Keep dry and away from direct moisture. Made to order in 5 to 7 business days; optional rush (+$25.99): made in 3 business days, plus shipping time.";

const PUMPKIN_CARE_SPEC_NO_RUSH =
  "Care & lead time: Keep dry and away from direct moisture. Made to order in 5 to 7 business days.";

/** Shopper-facing lead line. Rush-off copy reuses the existing delivery estimate. */
export function elaverixLeadLine(rushOn: boolean) {
  return rushOn ? ELAVERIX_LEAD_RUSH_LINE : ELAVERIX_DELIVERY_ESTIMATE;
}

/** Map stored spec lines for display. Catalog specs stay unchanged. */
export function elaverixSpecsForDisplay(specs: readonly string[], rushOn: boolean) {
  if (rushOn) return specs;
  return specs.map((line) => {
    if (line === LEAD_SPEC) return LEAD_SPEC_NO_RUSH;
    if (line === PUMPKIN_CARE_SPEC) return PUMPKIN_CARE_SPEC_NO_RUSH;
    return line;
  });
}

export const ELAVERIX_SKUS: readonly ElaverixSku[] = [
  {
    sku: "EL-HC-CAKE",
    visible: true,
    name: "One Happy Camper Personalized 3D Shaker Cake Topper",
    shortTitle: "Happy Camper 3D Cake Topper",
    priceCents: 3499,
    shippingCents: 0,
    blurb: 'Handmade 8" x 8" woodland camping shaker cake topper, personalized with your child\'s name and age.',
    description:
      "Turn a woodland birthday or smash cake into a tiny forest adventure. Made to order by Elaverix Party Studio, the One Happy Camper Cake Topper is a fully assembled 3D layered shaker with a sealed acetate window of loose sequins that shift with every tilt. A cheerful little camper, campfire, compass, map, trail signs, and woodland animals stack together around your child's name and age for a warm cake-table centerpiece you can save after the party. Shipping is included in the price.",
    specs: [
      'Size: About 8" x 8", fully assembled.',
      "Personalization: Child's name and age (up to 30 characters).",
      "Materials: Layered cardstock, paper, loose sequins, sealed acetate window, and a food-safe clear stake.",
      LEAD_SPEC,
      `Returns & safety: ${elaverixReturnsText("EL-HC-CAKE")} Decorative piece, not a toy; keep away from babies and toddlers.`,
    ],
    personalization: "name_age",
    personalizationLabel: "Name and age",
    personalizationHelper: "Name and age (up to 30 characters, e.g. Leo, 1)",
    rushEligible: true,
    image: {
      src: "/elaverix/EL-HC-CAKE.webp",
      width: 1000,
      height: 1000,
      alt: "One Happy Camper Personalized 3D Shaker Cake Topper",
    },
  },
  {
    sku: "EL-HC-CUP",
    visible: true,
    name: "One Happy Camper Woodland Cupcake Toppers, Set of 14",
    shortTitle: "Happy Camper Cupcake Set (14)",
    priceCents: 2799,
    shippingCents: 0,
    blurb: "Set of 14 handmade woodland camping cupcake toppers (7 designs, 2 of each), ready to place.",
    description:
      "Carry your camping theme across the whole dessert table with zero extra prep. Made to order by Elaverix Party Studio, this set of 14 layered cardstock cupcake toppers includes 7 woodland camping designs (2 of each), sized for standard cupcakes and ready to place straight out of the box. They are built to match the One Happy Camper Cake Topper and gable favor boxes for a cohesive, styled party table. Shipping is included in the price.",
    specs: [
      "What you get: 14 handmade cupcake toppers (7 woodland designs, 2 of each), ready to place with no assembly.",
      "Fit: Sized for standard cupcakes.",
      "Materials: Layered cardstock, premium paper, and food-safe sticks.",
      LEAD_SPEC,
      `Returns & safety: ${elaverixReturnsText("EL-HC-CUP")} Decorative piece, not a toy; keep away from babies and toddlers.`,
    ],
    personalization: "none",
    personalizationLabel: null,
    personalizationHelper: null,
    rushEligible: true,
    image: {
      src: "/elaverix/EL-HC-CUP.webp",
      width: 1000,
      height: 1000,
      alt: "One Happy Camper Woodland Cupcake Toppers, Set of 14",
    },
  },
  {
    sku: "EL-HC-GABLE",
    visible: true,
    name: "One Happy Camper Personalized Gable Favor Boxes, Set of 6",
    shortTitle: "Happy Camper Favor Boxes (6)",
    priceCents: 3999,
    shippingCents: 0,
    blurb: "Set of 6 handmade woodland camping gable favor boxes, personalized with your child's name and age.",
    description:
      "Send guests home with a piece of the party still in their hands. Made to order by Elaverix Party Studio, this set of 6 decorated gable favor boxes features the same woodland scout, campfire, trees, and explorer badges as the One Happy Camper Cake Topper, personalized with your child's name and age on all 6 boxes. Boxes ship flat and empty so you can easily fold, fill with candy, cookies, or small toys, and line them around the cake table. Shipping is included in the price.",
    specs: [
      "What you get: 6 handmade, decorated gable favor boxes (empty; ship flat for easy folding and filling).",
      "Personalization: Child's name and age, identical on all 6 boxes (up to 30 characters).",
      "Materials & use: Premium cardstock; sized for candy, cookies, or small toys.",
      LEAD_SPEC,
      `Returns & safety: ${elaverixReturnsText("EL-HC-GABLE")} Decorative favor box, not edible and not a toy; keep away from babies and toddlers.`,
    ],
    personalization: "name_age",
    personalizationLabel: "Name and age",
    personalizationHelper: "Name and age, same on all 6 boxes (up to 30 characters, e.g. Leo, 1)",
    rushEligible: true,
    image: {
      src: "/elaverix/EL-HC-GABLE.webp",
      width: 1000,
      height: 1000,
      alt: "One Happy Camper Personalized Gable Favor Boxes, Set of 6",
    },
  },
  {
    sku: "EL-HC-BUNDLE",
    visible: true,
    name: "One Happy Camper Personalized Party Bundle",
    shortTitle: "Happy Camper Party Bundle",
    priceCents: 7599,
    shippingCents: 0,
    blurb: "Complete woodland birthday set: 1 personalized shaker cake topper, 14 cupcake toppers, 6 favor boxes.",
    description:
      "Style the cake, the cupcakes, and the take-home favors in one coordinated order. Handmade to order by Elaverix Party Studio, the One Happy Camper Party Bundle brings together the personalized 3D shaker cake topper, 14 matching woodland cupcake toppers (7 designs, 2 of each), and 6 matching personalized gable favor boxes in one shipment. Everything shares the same forest palette and details, so your dessert table comes together effortlessly. Shipping is included in the price.",
    specs: [
      "What you get: 1 personalized One Happy Camper 3D shaker cake topper, 14 matching cupcake toppers (7 designs, 2 of each), and 6 matching personalized gable favor boxes.",
      "Personalization: Same child's name and age on the cake topper and all 6 gable boxes (up to 30 characters).",
      "Materials: Layered cardstock, sequins, sealed acetate, and food-safe sticks for the cake and cupcake toppers.",
      LEAD_SPEC,
      `Returns & safety: ${elaverixReturnsText("EL-HC-BUNDLE")} Decorative pieces, not toys; keep away from babies and toddlers.`,
    ],
    personalization: "name_age",
    personalizationLabel: "Name and age",
    personalizationHelper: "Name and age for cake topper and 6 gable boxes (up to 30 characters, e.g. Leo, 1)",
    rushEligible: true,
    image: {
      src: "/elaverix/EL-HC-BUNDLE.webp",
      width: 1000,
      height: 1000,
      alt: "One Happy Camper Personalized Party Bundle",
    },
  },
  {
    sku: "EL-LP-CAKE",
    visible: true,
    name: "Our Little Pumpkin Personalized Age Cake Topper, Blush & Gold",
    shortTitle: "Little Pumpkin Cake Topper",
    priceCents: 2699,
    shippingCents: 0,
    blurb: 'Handmade 6.5" x 6.5" blush and gold layered cardstock pumpkin cake topper, personalized with age.',
    description:
      'Soft blush, warm maple leaves, and gold glitter lettering give a birthday cake real shadow-box depth. Handmade to order by Elaverix Party Studio, the Our Little Pumpkin Cake Topper stacks about eight layers of textured and glitter cardstock into a blush-pink pumpkin with a curled stem, sage eucalyptus sprigs, and maple leaves in dark mauve, rose pink, and peach-copper. Personalized with your child\'s age in gold glitter and finished with a food-safe clear stake on the back, it arrives fully assembled and ready for the cake. Shipping is included in the price.',
    specs: [
      'Size: About 6.5" x 6.5", fully assembled (including stems and leaves), with about eight stacked layers.',
      'Personalization: Age only, in gold glitter; "OUR LITTLE / Pumpkin" wording as shown.',
      "Materials: Cardstock, textured cardstock, glitter cardstock, printed paper, and a food-safe clear stake with back stick holder.",
      PUMPKIN_CARE_SPEC,
      `Returns & safety: ${elaverixReturnsText("EL-LP-CAKE")} Decorative piece, not a toy; keep away from babies and toddlers.`,
    ],
    personalization: "age",
    personalizationLabel: "Age",
    personalizationHelper: "Age only (e.g. 1 or 2)",
    rushEligible: true,
    image: {
      src: "/elaverix/EL-LP-CAKE.webp",
      width: 1000,
      height: 1000,
      alt: "Our Little Pumpkin Personalized Age Cake Topper, Blush & Gold",
    },
  },
  {
    sku: "EL-LD-GIRL",
    visible: true,
    name: "One Lucky Duck Personalized Shaker Cake Topper, Pink & Purple",
    shortTitle: "Lucky Duck Cake Topper, Pink",
    priceCents: 3499,
    shippingCents: 0,
    blurb: 'Handmade 7" x 7.5" pink and purple duckling shaker cake topper, personalized with name and age.',
    description:
      "Bring gentle sparkle to a first birthday or smash cake photo shoot. Handmade to order by Elaverix Party Studio, the pink, purple, and yellow One Lucky Duck Cake Topper pairs a duckling in a striped party hat with a sealed sequin shaker window that moves as you tilt it. White daisies finished with clustered gold rhinestone centers sit right beside your child's personalized name and age, ready to place on the cake and tuck into a keepsake box afterward. Shipping is included in the price.",
    specs: [
      'Size: About 7" x 7.5", fully assembled.',
      "Personalization: Child's name and age (up to 30 characters).",
      "Materials: Layered cardstock, sequins, rhinestones, sealed acetate window, and a food-safe clear stake.",
      LEAD_SPEC,
      `Returns & safety: ${elaverixReturnsText("EL-LD-GIRL")} Decorative piece, not a toy; keep away from babies and toddlers.`,
    ],
    personalization: "name_age",
    personalizationLabel: "Name and age",
    personalizationHelper: "Name and age (up to 30 characters, e.g. Maya, 1)",
    rushEligible: true,
    image: {
      src: "/elaverix/EL-LD-GIRL.webp",
      width: 1000,
      height: 1000,
      alt: "One Lucky Duck Personalized Shaker Cake Topper, Pink & Purple",
    },
  },
  {
    sku: "EL-LD-BOY",
    visible: true,
    name: "One Lucky Duck Personalized Shaker Cake Topper, Blue & Yellow",
    shortTitle: "Lucky Duck Cake Topper, Blue",
    priceCents: 3499,
    shippingCents: 0,
    blurb: 'Handmade 7" x 7.5" blue and yellow duckling shaker cake topper, personalized with name and age.',
    description:
      "A sweet, layered keepsake for a duckling birthday or smash cake table. Handmade to order by Elaverix Party Studio in a cheerful blue and yellow palette, this fully assembled shaker topper features a little duck in a bowtie, a bright sun, soft clouds, and a sealed acetate window filled with moving sequins. Pair it with the pink and purple Lucky Duck topper for twins, cousins, or a two-cake table that feels like one coordinated party. Shipping is included in the price.",
    specs: [
      'Size: About 7" x 7.5", fully assembled.',
      "Personalization: Child's name and age (up to 30 characters).",
      "Materials: Layered cardstock, sequins, sealed acetate window, and a food-safe clear stake.",
      LEAD_SPEC,
      `Returns & safety: ${elaverixReturnsText("EL-LD-BOY")} Decorative piece, not a toy; keep away from babies and toddlers.`,
    ],
    personalization: "name_age",
    personalizationLabel: "Name and age",
    personalizationHelper: "Name and age (up to 30 characters, e.g. Theo, 1)",
    rushEligible: true,
    image: {
      src: "/elaverix/EL-LD-BOY.webp",
      width: 1000,
      height: 1000,
      alt: "One Lucky Duck Personalized Shaker Cake Topper, Blue & Yellow",
    },
  },
];

export function visibleElaverixSkus(skus: readonly ElaverixSku[] = ELAVERIX_SKUS) {
  return skus.filter((sku) => sku.visible);
}

export function elaverixBySku(sku: string) {
  return visibleElaverixSkus().find((item) => item.sku === sku);
}

export function elaverixCents(productId: string | null | undefined) {
  const sku = productId ? elaverixBySku(productId) : undefined;
  return sku ? sku.priceCents : null;
}

export function elaverixNeedsPersonalization(productId: string | null | undefined) {
  const sku = productId ? elaverixBySku(productId) : undefined;
  return Boolean(sku && sku.personalization !== "none");
}

export function elaverixRushEligible(productId: string | null | undefined) {
  const sku = productId ? elaverixBySku(productId) : undefined;
  return Boolean(sku?.rushEligible);
}

export function elaverixProductPath(sku: string) {
  return `/shop/${sku}`;
}

export function elaverixSitemapPaths() {
  return visibleElaverixSkus().map((item) => elaverixProductPath(item.sku));
}

export function formatElaverixPrice(cents: number) {
  return `$${(cents / 100).toFixed(2)}`;
}

export function elaverixPublicBlob(sku: ElaverixSku) {
  return [
    sku.name,
    sku.shortTitle,
    sku.blurb,
    sku.description,
    ...sku.specs,
    sku.image.alt,
    sku.personalizationLabel ?? "",
    sku.personalizationHelper ?? "",
  ].join("\n");
}

const EMOJI = /\p{Extended_Pictographic}/u;

/** Trim, collapse whitespace, and drop characters below U+0020. Capitalization stays as entered. */
export function normalizeElaverixPersonalization(raw: string) {
  let cleaned = "";
  for (const char of raw) {
    const code = char.codePointAt(0) ?? 0;
    if (code < 0x20) continue;
    cleaned += char;
  }
  return cleaned.trim().replace(/\s+/g, " ");
}

export function elaverixPersonalizationIssue(raw: string | null | undefined, required: boolean) {
  if (!required) return null;
  const text = normalizeElaverixPersonalization(raw ?? "");
  if (!text) return ELAVERIX_PERSONALIZATION_ERROR;
  if (text.length > 30) return ELAVERIX_PERSONALIZATION_ERROR;
  const lower = text.toLowerCase();
  if (lower.includes("http") || lower.includes("www.") || text.includes("@") || EMOJI.test(text)) {
    return ELAVERIX_PERSONALIZATION_ERROR;
  }
  return null;
}
