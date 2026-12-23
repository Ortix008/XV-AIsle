/**
 * American Dog Pets shelf. Shopper-facing facts only.
 * Cost and wholesale figures are never stored here.
 */

export { AMERICAN_DOG_SKU_IDS, isAmericanDogSku } from "./american-dog-ids";

export const AMERICAN_DOG_BRAND = "American Dog";
export const AMERICAN_DOG_AISLE = "pets";

export const AMERICAN_DOG_SHIPPING_LINE = "Shipping is included in the price.";

export const AMERICAN_DOG_DELIVERY_ESTIMATE =
  "5 to 7 business days processing, plus 3 to 5 business days US shipping";

export const AMERICAN_DOG_FULFILLED_NOTE =
  "Made and fulfilled in Denver, CO by American Dog. Please allow 5 to 7 business days for processing, plus an estimated 3 to 5 business days for US shipping. Tracking is emailed when your order ships.";

/** Approved returns line. {SUPPORT_EMAIL} is filled from SUPPORT_EMAIL at render time. */
export const AMERICAN_DOG_RETURNS_LINE =
  "Covered by our 14-day return window from delivery (original packaging and box required). Email {SUPPORT_EMAIL} with your order number to start a return.";

export const AMERICAN_DOG_SOLD_BY = "XV-AIsle";
export const AMERICAN_DOG_SHIPS_FROM = "American Dog, Denver, CO";
export const AMERICAN_DOG_SHIPS_TO = "US addresses only";
export const AMERICAN_DOG_RETURNS_FACT = "14 days from delivery (original packaging and box required)";

export const AMERICAN_DOG_SELLER_LINE = "Sold by XV-AIsle";

export const AMERICAN_DOG_CHECKOUT_CLOSED_LINE =
  "We're not taking orders yet, but we're happy to help in the meantime. Email us at {SUPPORT_EMAIL}.";

export const AMERICAN_DOG_HANDLING_DAYS = [5, 7] as const;
export const AMERICAN_DOG_TRANSIT_DAYS = [3, 5] as const;
export const AMERICAN_DOG_FACTS_CHECKED_ON = "2026-12-22";

export type AmericanDogSku = {
  sku: string;
  visible: boolean;
  name: string;
  shortTitle: string;
  priceCents: number;
  shippingCents: 0;
  blurb: string;
  description: string;
  specs: readonly string[];
  image: { src: string; width: 1000; height: 1000; alt: string };
};

export const AMERICAN_DOG_SKUS: readonly AmericanDogSku[] = [
  {
    sku: "AD-CP36",
    visible: true,
    name: 'American Dog Armor 36" Crate Pad, Black',
    shortTitle: 'Armor 36" Crate Pad, Black',
    priceCents: 9500,
    shippingCents: 0,
    blurb: 'Rugged 36" x 24" Black crate pad made in Denver, CO with a washable 1680D nylon ballistic cover.',
    description:
      'Give your dog a tough, comfortable spot inside a 36-inch crate without replacing torn pads every season. Made in Denver, CO by American Dog, the Armor 36" Crate Pad in Black wraps a 420D inner mattress and poly fiber comfort filling inside a rugged 1680D Nylon Ballistic outer cover designed for diggers, scratchers, and chewers. Four corner ties help keep the pad secured inside the crate, and a hidden YKK zipper lets you pull off the quick-dry cover and toss it in the wash whenever it needs a refresh. Shipping is included in the price.',
    specs: [
      'Size & color: 36" x 24" x 1.5", Black.',
      "Outer cover: Removable 1680D Nylon Ballistic cover; machine washable and quick dry.",
      "Inside build: 420D inner mattress liner with poly fiber comfort filling.",
      "Hardware & fit: Hidden YKK zipper closure and corner ties to secure the pad to a crate.",
      "Made in the USA: Made and fulfilled in Denver, CO by American Dog.",
    ],
    image: {
      src: "/american-dog/AD-CP36.webp",
      width: 1000,
      height: 1000,
      alt: 'American Dog Armor 36" Crate Pad, Black',
    },
  },
  {
    sku: "AD-CP42",
    visible: true,
    name: 'American Dog Armor 42" Crate Pad, Camel',
    shortTitle: 'Armor 42" Crate Pad, Camel',
    priceCents: 11500,
    shippingCents: 0,
    blurb: 'Rugged 42" x 28" Camel crate pad made in Denver, CO with a washable 1680D nylon ballistic cover.',
    description:
      'Built for larger crates and dogs that love to dig before they settle in. Made in Denver, CO by American Dog, the Armor 42" Crate Pad in Camel pairs a 420D inner mattress and poly fiber comfort filling with a heavy-duty 1680D Nylon Ballistic outer cover designed for scratchers, diggers, and chewers. Corner ties anchor the pad in place inside your 42-inch crate, and the hidden YKK zipper makes it simple to slip off the quick-dry cover for machine washing. Shipping is included in the price.',
    specs: [
      'Size & color: 42" x 28" x 1.5", Camel.',
      "Outer cover: Removable 1680D Nylon Ballistic cover; machine washable and quick dry.",
      "Inside build: 420D inner mattress liner with poly fiber comfort filling.",
      "Hardware & fit: Hidden YKK zipper closure and corner ties to secure the pad to a crate.",
      "Made in the USA: Made and fulfilled in Denver, CO by American Dog.",
    ],
    image: {
      src: "/american-dog/AD-CP42.webp",
      width: 1000,
      height: 1000,
      alt: 'American Dog Armor 42" Crate Pad, Camel',
    },
  },
  {
    sku: "AD-FCXL",
    visible: true,
    name: "American Dog Furvana Cloud Bolstered Dog Bed, XL Black",
    shortTitle: "Furvana Cloud Bed, XL Black",
    priceCents: 13900,
    shippingCents: 0,
    blurb: 'Plush XL 42" x 32" Black bolstered dog bed made in Denver, CO with a washable fleece top cover.',
    description:
      'Soft up top and tough underneath, the Furvana Cloud Bolstered Dog Bed gives bigger dogs a cozy place to stretch out and rest their head. Made in Denver, CO by American Dog, this XLarge 42" x 32" bed in Black features a plush, textured Minky Rose Fleece outer cover over a moisture-resistant mattress liner, plus a 1680D Nylon Ballistic bottom with a non-skid strip to help keep it in place. Bolsters filled with 100% up-cycled Prime Foam and an up-cycled Dacron fiber mattress deliver contouring support in a lighter-weight build than American Dog\'s round bolster beds. When it is time to clean up, unzip the YKK zipper to machine wash the cover on a quick-dry, low-heat cycle (hand wash inner pads only). Shipping is included in the price.',
    specs: [
      'Size & color: XLarge, 42" x 32", Black.',
      "Outer cover & base: Soft, textured Minky Rose Fleece cover with a 1680D Nylon Ballistic bottom and non-skid strip; YKK zippers.",
      "Fill & support: Bolsters filled with 100% up-cycled Prime Foam and a mattress with up-cycled Dacron fiber fill; American Dog Billow Nesting Technology.",
      "Care & durability: Removable, machine-washable cover (quick dry, low heat); moisture-resistant mattress liner; inner pads hand wash only; built for heavy scratchers and diggers.",
      "Made in the USA: Made and fulfilled in Denver, CO by American Dog.",
    ],
    image: {
      src: "/american-dog/AD-FCXL.webp",
      width: 1000,
      height: 1000,
      alt: "American Dog Furvana Cloud Bolstered Dog Bed, XL Black",
    },
  },
  {
    sku: "AD-RALG",
    visible: true,
    name: "American Dog Armor Round Dog Bed, Large Black",
    shortTitle: "Armor Round Bed, Large Black",
    priceCents: 16500,
    shippingCents: 0,
    blurb: 'Waterproof 37" Large Black orthopedic round dog bed made in Denver, CO with 1680D nylon armor.',
    description:
      'Made for dogs that are hard on their beds, at home or out on a camping trip. Crafted in Denver, CO by American Dog, the Large 37" Armor Round Dog Bed in Black uses rugged, waterproof 1680D Nylon Ballistic fabric on the cover and bottom, complete with non-skid strips and hidden YKK zippers. Inside, American Dog\'s Recover Nesting Technology pairs a proprietary blend of shredded memory foam and prime foam for orthopedic comfort. Built for heavy scratchers, diggers, and chewers, it is easy to keep clean: remove the outer cover to machine wash and quick dry on low heat (hand wash the inner liner only). Shipping is included in the price.',
    specs: [
      'Size & color: Large (37" round), Black.',
      "Outer cover & base: Rugged, waterproof 1680D Nylon Ballistic outer cover and bottom with non-skid strips; YKK zippers with hidden closure.",
      "Fill & comfort: Orthopedic mattress with a proprietary blend of shredded memory foam and prime foam; American Dog Recover Nesting Technology.",
      "Care & use: Removable, machine-washable cover (quick dry, low heat); inner liner hand wash only; built for heavy scratchers, diggers, and chewers; great for camping or outdoor use.",
      "Made in the USA: Made and fulfilled in Denver, CO by American Dog.",
    ],
    image: {
      src: "/american-dog/AD-RALG.webp",
      width: 1000,
      height: 1000,
      alt: "American Dog Armor Round Dog Bed, Large Black",
    },
  },
  {
    sku: "AD-RE42",
    visible: true,
    name: 'American Dog Armor Rectangle Dog Bed, Large 42" Black',
    shortTitle: 'Armor 42" Bed, Large Black',
    priceCents: 19000,
    shippingCents: 0,
    blurb: 'Waterproof 42" x 28" Black orthopedic dog bed made in Denver, CO with rugged 1680D nylon fabric.',
    description:
      'Room to sprawl, built to hold up indoors or outdoors. Made in Denver, CO by American Dog, the Large 42" Armor Rectangle Dog Bed in Black measures 42" x 28" x 4.5" and wraps an orthopedic mattress of shredded memory foam and prime foam inside rugged, waterproof 1680D Nylon Ballistic fabric. Non-skid strips on the 1680D Nylon Ballistic bottom help keep it steady on smooth floors, and hidden YKK zippers tuck safely out of reach for heavy scratchers, diggers, and chewers. Take off the cover anytime to machine wash and quick dry on low heat (hand wash the inner liner only). Shipping is included in the price.',
    specs: [
      'Size & color: Large 42" (42" x 28" x 4.5"), Black.',
      "Outer cover & base: Rugged, waterproof 1680D Nylon Ballistic outer cover and bottom with non-skid strips; YKK zippers with hidden closure.",
      "Fill & comfort: Orthopedic mattress with a proprietary blend of shredded memory foam and prime foam; American Dog Recover Nesting Technology.",
      "Care & use: Removable, machine-washable cover (quick dry, low heat); inner liner hand wash only; built for heavy scratchers, diggers, and chewers; great for camping or outdoor use.",
      "Made in the USA: Made and fulfilled in Denver, CO by American Dog.",
    ],
    image: {
      src: "/american-dog/AD-RE42.webp",
      width: 1000,
      height: 1000,
      alt: 'American Dog Armor Rectangle Dog Bed, Large 42" Black',
    },
  },
  {
    sku: "AD-RBLG",
    visible: true,
    name: "American Dog Armor Round Bolstered Dog Bed, Large Charcoal",
    shortTitle: "Armor Bolster Bed, Lg Charcoal",
    priceCents: 22500,
    shippingCents: 0,
    blurb: 'Waterproof 37" Charcoal orthopedic bolstered dog bed made in Denver, CO with 1680D nylon armor.',
    description:
      'For dogs that love to curl up against a supportive wall, without sacrificing durability. Made in Denver, CO by American Dog, the Large Armor Round Bolstered Dog Bed in Charcoal gives your pup a 37" outer diameter and 30" inner diameter nest surrounded by bolsters filled with 100% up-cycled Prime Foam. Underneath, an orthopedic mattress blends shredded memory foam and prime foam with Recover Nesting Technology, all wrapped in rugged, waterproof 1680D Nylon Ballistic fabric with non-skid bottom strips and hidden YKK zippers. Built for heavy scratchers, diggers, and chewers at home or outdoors, with a removable machine-washable cover (quick dry, low heat; hand wash inner liner only). Shipping is included in the price.',
    specs: [
      'Size & color: Large (37" outer diameter, 30" inner diameter), Charcoal.',
      "Outer cover & base: Rugged, waterproof 1680D Nylon Ballistic outer cover and bottom with non-skid strips; YKK zippers with hidden closure.",
      "Fill & comfort: Enclosed bolster walls filled with 100% up-cycled Prime Foam plus an orthopedic shredded memory foam and prime foam mattress; American Dog Recover Nesting Technology.",
      "Care & use: Removable, machine-washable cover (quick dry, low heat); inner liner hand wash only; built for heavy scratchers, diggers, and chewers; great for camping or outdoor use.",
      "Made in the USA: Made and fulfilled in Denver, CO by American Dog.",
    ],
    image: {
      src: "/american-dog/AD-RBLG.webp",
      width: 1000,
      height: 1000,
      alt: "American Dog Armor Round Bolstered Dog Bed, Large Charcoal",
    },
  },
];

export function visibleAmericanDogSkus(skus: readonly AmericanDogSku[] = AMERICAN_DOG_SKUS) {
  return skus.filter((sku) => sku.visible);
}

export function americanDogBySku(sku: string) {
  return visibleAmericanDogSkus().find((item) => item.sku === sku);
}

export function americanDogCents(productId: string | null | undefined) {
  const sku = productId ? americanDogBySku(productId) : undefined;
  return sku ? sku.priceCents : null;
}

export function americanDogProductPath(sku: string) {
  return `/shop/${sku}`;
}

export function americanDogSitemapPaths() {
  return visibleAmericanDogSkus().map((item) => americanDogProductPath(item.sku));
}

export function formatAmericanDogPrice(cents: number) {
  return `$${(cents / 100).toFixed(2)}`;
}

export function americanDogPublicBlob(sku: AmericanDogSku) {
  return [sku.name, sku.shortTitle, sku.blurb, sku.description, ...sku.specs, sku.image.alt].join("\n");
}
