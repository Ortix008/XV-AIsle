/**
 * Anderson Teak shelf. Shopper-facing facts only (MAP, dims, weight, lead time, UPC).
 * Cost and wholesale figures are never stored here.
 * KC-053 and BCA-055 stay in the list with visible:false so hiding a SKU is a one-line change.
 */

import { SHIPPING_INCLUDED_SKUS } from "./anderson-shipping";

export const ANDERSON_SELLER_LINE = "Sold by XV-AIsle · Ships from Anderson Teak";

export const ANDERSON_FEE_GLANCE =
  "Returns on this item must be unassembled and in the original box. You pay return shipping, and the original delivery cost comes out of your refund.";

export const ANDERSON_INCLUDED_REFUND =
  "Because shipping is included, your refund is the full item price, with nothing taken out for delivery.";

/** Shipping-included items replace only the delivery-deduction sentence. Everything else stays. */
export function andersonReturnsFee(shippingCents: number | null) {
  if (shippingCents !== 0) return ANDERSON_FEE_GLANCE;
  return `Returns on this item must be unassembled and in the original box. You pay return shipping. ${ANDERSON_INCLUDED_REFUND}`;
}

export const ANDERSON_DELIVERY_REFUND =
  "You pay return shipping, and the original delivery cost comes out of your refund.";

export const ANDERSON_TAX_REFUND = "Tax is refunded in full.";

export const ANDERSON_RETURNS_HEADING = "Returns for this item work a little differently";

export const ANDERSON_SHIPS_FROM = "Anderson Teak's US warehouse.";

export const DELIVERY_HEADING = "Delivery estimate";

export const DELIVERY_SHIPS_FROM = "Ships from Anderson Teak's US warehouse.";

export const DELIVERY_ESTIMATE_NOTE = "These are estimates, so we can't promise a specific day.";

export const DELIVERY_TRACKING = "We'll email you tracking when it ships.";

export const DELIVERY_HOLIDAY =
  "Orders placed Dec 24 to 28 or Dec 31 to Jan 4 ship later, once the warehouse reopens.";

export function deliveryLeadLine(leadBusinessDays: number) {
  return `Leaves the warehouse in about ${leadBusinessDays} business days, then takes 3 to 5 business days to reach you.`;
}

export const ANDERSON_RETURN_WINDOW = "You have 14 days to start a return.";

export const ANDERSON_RETURN_SHIPPING = "Return shipping is paid by the shopper.";

export { ANDERSON_RETURN_BOX } from "./anderson-copy";

export const ANDERSON_RETURNS_NOTE =
  "Returns go back to Anderson Teak's US warehouse. We'll email you the return address when you start a return.";

export const ANDERSON_DAMAGE_LINE = "Arrived damaged? Reach out to us and we'll help.";

/** Closed checkout line. The address is filled from SUPPORT_EMAIL at render time. */
export const ANDERSON_CHECKOUT_CLOSED_LINE =
  "We're not taking orders yet, but we're happy to help in the meantime. Email us at {SUPPORT_EMAIL}.";

export const ANDERSON_HOLIDAY_NOTE =
  "Orders placed Dec 24 to 28 or Dec 31 to Jan 4 ship late, after the warehouse reopens.";

export const ANDERSON_TRANSIT = "3 to 5 business days";

export const ANDERSON_BAND_HEADING = "Sold by XV-AIsle";

export const ANDERSON_BAND_INTRO = "These come straight from Anderson Teak's US warehouse.";

export const ANDERSON_RECALL_LINE = "No recalls found in CPSC records, checked Dec 4, 2026";

export const ANDERSON_RECALL_HREF = "https://www.cpsc.gov/Recalls";

export const ANDERSON_RECALL_VALUE = "Unknown";

export const ANDERSON_DAMAGE_VALUE = "Unknown";

export const TVL_TIP_OVER =
  "Put your TV only on furniture made for it. Anchor the TV and the stand to the wall so they can't tip over.";

export const TVL_FIT_LINE = 'Fits TVs up to 65". The top holds up to 154 lb.';

export type AndersonAisle = "Kitchen" | "Home & Gifts" | "Office" | "Patio";

export type AndersonSku = {
  sku: string;
  visible: boolean;
  upc: string;
  /** Supplier name. Manufactured-wood pieces must not include the word teak. */
  name: string;
  aisle: AndersonAisle;
  mapCents: number;
  weightLb: number;
  dimensions: string;
  /** Warehouse handling, in business days. Transit is separate. Null hides the Delivery block. */
  leadBusinessDays: number | null;
  manufacturedWood: boolean;
  image: { src: string; srcSet: string; width: number; height: number; alt: string };
  hook: string;
  benefits: readonly string[];
  specs: string;
  safety?: string;
  /** Shopper-facing shipping amount. 0 means shipping is included. Null until a figure is ready to show. */
  shippingCents: number | null;
};

function photo(sku: string, width: number, height: number, alt: string): AndersonSku["image"] {
  const base = `/anderson/${sku}`;
  return {
    src: `${base}-800.webp`,
    srcSet: `${base}-400.webp 400w, ${base}-800.webp 800w`,
    width,
    height,
    alt,
  };
}

export function deliveryEstimate(leadBusinessDays: number) {
  return `Leaves the warehouse in about ${leadBusinessDays} business days, then ${ANDERSON_TRANSIT} to reach you. That's an estimate, so we can't promise a specific day. Tracking is emailed when it ships.`;
}

const ANDERSON_SKU_ROWS: readonly Omit<AndersonSku, "shippingCents">[] = [
  {
    sku: "KC-053",
    visible: false,
    upc: "",
    name: "Hidden SKU KC-053",
    aisle: "Kitchen",
    mapCents: 0,
    weightLb: 0,
    dimensions: "",
    leadBusinessDays: 0,
    manufacturedWood: true,
    image: photo("KC-033", 800, 667, ""),
    hook: "",
    benefits: [],
    specs: "",
  },
  {
    sku: "BCA-055",
    visible: false,
    upc: "",
    name: "Hidden SKU BCA-055",
    aisle: "Kitchen",
    mapCents: 0,
    weightLb: 0,
    dimensions: "",
    leadBusinessDays: 0,
    manufacturedWood: false,
    image: photo("LS-024", 800, 800, ""),
    hook: "",
    benefits: [],
    specs: "",
  },
  {
    sku: "KC-033",
    visible: true,
    upc: "604947382443",
    name: "Aston Kitchen Cart",
    aisle: "Kitchen",
    mapCents: 35400,
    weightLb: 68,
    dimensions: '33.5"W x 17.7"D x 34.4"H',
    leadBusinessDays: 2,
    manufacturedWood: true,
    image: photo("KC-033", 800, 667, "Aston kitchen cart, front view."),
    hook: "Extra counter space that rolls where you need it.",
    benefits: [
      "A pull-out extension table with a lock nearly doubles the top.",
      "Five wheels, two with brakes, so it moves easily and stays put.",
      "Shelves up top and a closed cabinet below keep things handy.",
    ],
    specs:
      '33.5" W x 17.7" D x 34.4" H · 68 lb · holds up to 136 lb · manufactured wood with a brown oak PVC laminate top that resists water · 2 shelves, 1 cabinet · extension table adds 16" · assembly required.',
  },
  {
    sku: "LS-024",
    visible: true,
    upc: "082045289671",
    name: 'Teak Lazy Susan, 24"',
    aisle: "Kitchen",
    mapCents: 30000,
    weightLb: 8,
    dimensions: '24"W x 24"D x 1.5"H',
    leadBusinessDays: 5,
    manufacturedWood: false,
    image: photo("LS-024", 800, 800, "Teak lazy susan, 24 inch, front view."),
    hook: "Pass every dish around the table with one easy spin.",
    benefits: [
      "Made from solid teak with a smooth, sanded natural finish.",
      "Fits big tables where reaching across is hard.",
      "Works as a cake turntable too. Has a center hole with a brass plug.",
    ],
    specs: '24" across · 1.5" H · 8 lb · solid teak · no assembly needed · 2-year Anderson limited warranty.',
  },
  {
    sku: "SPA-5050",
    visible: true,
    upc: "082045295573",
    name: "Teak Shower Mat, Roll It and Go",
    aisle: "Home & Gifts",
    mapCents: 15000,
    weightLb: 7,
    dimensions: '20"W x 20"D x 1"H',
    leadBusinessDays: 3,
    manufacturedWood: false,
    image: photo("SPA-5050", 800, 800, "Teak shower mat, roll it and go, front view."),
    hook: "A teak mat you can roll up and take anywhere.",
    benefits: [
      "Teak sealed with a water-based coat to help with moisture.",
      "Use it in the shower, by the pool, or as a door mat.",
      "Rolls up for travel.",
    ],
    specs: '20" x 20" · 1" H · 7 lb · teak with water-based sealer · no assembly needed · 2-year Anderson limited warranty.',
  },
  {
    sku: "SPA-6161",
    visible: true,
    upc: "082045295580",
    name: "Square Teak Shower Mat",
    aisle: "Home & Gifts",
    mapCents: 18000,
    weightLb: 8,
    dimensions: '24"W x 24"D x 1.25"H',
    leadBusinessDays: 3,
    manufacturedWood: false,
    image: photo("SPA-6161", 800, 800, "Square teak shower mat, front view."),
    hook: "A warm teak floor for your shower or spa.",
    benefits: [
      "Teak sealed with a water-based coat to help with moisture.",
      "Fits by a tub, spa, shower, or front door.",
    ],
    specs: '24" x 24" · 1.25" H · 8 lb · teak with water-based sealer · no assembly needed · 2-year Anderson limited warranty.',
  },
  {
    sku: "SPA-3120",
    visible: true,
    upc: "0082045295986",
    name: "Rectangular Teak Shower Mat, Roll It and Go",
    aisle: "Home & Gifts",
    mapCents: 20000,
    weightLb: 15,
    dimensions: '31"W x 20"D x 1"H',
    leadBusinessDays: 5,
    manufacturedWood: false,
    image: photo("SPA-3120", 800, 800, "Rectangular teak shower mat, roll it and go, front view."),
    hook: "More room to step out, still easy to roll up.",
    benefits: [
      "Teak sealed with a water-based coat to help with moisture.",
      "Longer shape for a tub, spa, shower, or front door.",
    ],
    specs: '31" x 20" · 1" H · 15 lb · teak with water-based sealer · no assembly needed · 2-year Anderson limited warranty.',
  },
  {
    sku: "CT-4320",
    visible: true,
    upc: "604947382313",
    name: "Bodrum Coffee Table",
    aisle: "Home & Gifts",
    mapCents: 30700,
    weightLb: 62,
    dimensions: '43"W x 20"D x 17"H',
    leadBusinessDays: 2,
    manufacturedWood: true,
    image: photo("CT-4320", 800, 800, "Bodrum coffee table, front view."),
    hook: "A coffee table with room to tuck things away.",
    benefits: [
      "Two slide-out drawers with rattan-look fronts and gold-plated handles.",
      "Adjustable foot caps in the middle help it sit steady.",
    ],
    specs:
      '43" W x 20" D x 17" H · 62 lb · holds up to 140 lb · manufactured wood with oak-look paper foil finish · synthetic rattan drawer fronts · assembly required.',
  },
  {
    sku: "TVL-059",
    visible: true,
    upc: "604947382351",
    name: 'Altus 59" TV Stand',
    aisle: "Home & Gifts",
    mapCents: 37500,
    weightLb: 63,
    dimensions: '59"W x 16.5"D x 17.7"H',
    leadBusinessDays: 2,
    manufacturedWood: true,
    image: photo("TVL-059", 800, 800, "Altus 59 inch TV stand, front view."),
    hook: "A tidy home for your TV, games, and cables.",
    benefits: [
      TVL_FIT_LINE,
      "Two grommet holes keep cords neat. Two side cabinets hold the rest.",
      "Removable glass center divider with a blue LED light.",
    ],
    // TODO(facts): Bulkload also lists a whole-stand weight capacity. It is omitted so it is never printed as the top shelf.
    specs:
      '59" W x 16.5" D x 17.7" H · 63 lb · manufactured wood, light grey high gloss · 2 cabinets · assembly required.',
    safety: TVL_TIP_OVER,
  },
  {
    sku: "WDH-047",
    visible: false,
    upc: "604947382412",
    name: 'Haslev 47" Writing Desk',
    aisle: "Office",
    mapCents: 34500,
    weightLb: 65,
    dimensions: '47"W x 21.6"D x 29.6"H',
    leadBusinessDays: 2,
    manufacturedWood: true,
    image: photo("WDH-047", 800, 800, "Haslev 47 inch writing desk, front view."),
    hook: "A compact desk that fits a bedroom or living room nook.",
    benefits: [
      "Laminate top resists water, scratches, and dents.",
      "One metal-runner drawer plus open storage below.",
      "Steel legs and a finished back, so it can face the room.",
    ],
    specs:
      '46.8" W x 21.6" D x 29.6" H · 65 lb · holds up to 140 lb (top up to 110 lb) · manufactured wood top, steel base · 1 drawer, 1 cabinet · assembly required.',
  },
  {
    sku: "TB-020MS",
    visible: true,
    upc: "082045288544",
    name: 'Bahama Teak Mini Side Table, 20"',
    aisle: "Patio",
    mapCents: 17500,
    weightLb: 24,
    dimensions: '20"W x 20"D x 16"H',
    leadBusinessDays: 5,
    manufacturedWood: false,
    image: photo("TB-020MS", 800, 800, "Bahama teak mini side table, 20 inch, front view."),
    hook: "A little teak table for your drink, book, or snack.",
    benefits: [
      "Wide teak slats with a smooth, sanded natural finish.",
      "Fits between loungers or beside chairs and benches.",
    ],
    specs: '20" W x 20" D x 16" H · 24 lb · teak · assembly required · 2-year Anderson limited warranty.',
  },
  {
    sku: "DS-3026",
    visible: true,
    upc: "0082045296006",
    name: "Amalfi Teak Side Table",
    aisle: "Patio",
    mapCents: 25000,
    weightLb: 15,
    dimensions: '18"W x 22"D x 16.5"H',
    leadBusinessDays: 5,
    manufacturedWood: false,
    image: photo("DS-3026", 800, 800, "Amalfi teak side table, front view."),
    hook: "An easy-care teak side table made for outdoor living.",
    benefits: [
      "Solid kiln-dried teak sealed with a water-based coat.",
      "Matches the Amalfi deep seating armchair.",
      "Arrives flat and needs only a little assembly.",
    ],
    specs:
      '18" W x 22" D x 16.5" H · 15 lb · teak with water-based sealer · assembly required · 2-year Anderson limited warranty.',
  },
  {
    sku: "TBF-5080R",
    visible: true,
    upc: "082045295627",
    name: 'Montage Teak Folding Table, 20" Round',
    aisle: "Patio",
    mapCents: 25000,
    weightLb: 15,
    dimensions: '20"W x 20"D x 20"H',
    leadBusinessDays: 5,
    manufacturedWood: false,
    image: photo("TBF-5080R", 800, 1203, "Montage teak folding table, 20 inch round, front view."),
    hook: "A fold-and-carry teak table for wherever you sit.",
    benefits: [
      "Folds flat to carry or store.",
      "Teak sealed with a water-based coat.",
      "Sized for a book, a drink, or a snack.",
    ],
    specs: '20" across · 20" H · 15 lb · teak with water-based sealer · no assembly needed · 2-year Anderson limited warranty.',
  },
  {
    sku: "PL-001",
    visible: true,
    upc: "082045295849",
    name: 'Teak Planter Box, 18"',
    aisle: "Patio",
    mapCents: 32000,
    weightLb: 27,
    dimensions: '18"W x 18"D x 19"H',
    leadBusinessDays: 5,
    manufacturedWood: false,
    image: photo("PL-001", 800, 800, "Teak planter box, 18 inch, front view."),
    hook: "A solid teak home for small and medium plants.",
    benefits: [
      "Made to stay outside. Teak weathers to a soft grey over time.",
      "Works indoors too.",
      "Pot liner not included.",
    ],
    specs:
      '18" W x 18" D x 19" H · 27 lb · teak with water-based sealer · assembly required · 2-year Anderson limited warranty.',
  },
];

export const ANDERSON_SKUS: readonly AndersonSku[] = ANDERSON_SKU_ROWS.map((row) => ({
  ...row,
  shippingCents: SHIPPING_INCLUDED_SKUS.has(row.sku) ? 0 : null,
}));

export function visibleAndersonSkus(skus: readonly AndersonSku[] = ANDERSON_SKUS) {
  return skus.filter((sku) => sku.visible);
}

export function andersonBySku(sku: string) {
  return visibleAndersonSkus().find((item) => item.sku === sku);
}

export function kitchenAndersonSkus() {
  return visibleAndersonSkus().filter((item) => item.sku === "KC-033" || item.sku === "LS-024");
}

export function andersonProductPath(sku: string) {
  return `/aisles/anderson-teak/${sku}`;
}

export function andersonSitemapPaths() {
  return ["/aisles/anderson-teak", "/aisles/anderson-teak/returns", ...visibleAndersonSkus().map((item) => andersonProductPath(item.sku))];
}

export function formatMapPrice(cents: number) {
  return `$${(cents / 100).toFixed(2)}`;
}

export function andersonPublicBlob(sku: AndersonSku) {
  return [sku.name, sku.hook, ...sku.benefits, sku.specs, sku.safety ?? "", sku.image.alt].join("\n");
}

/** Contiguous US states. AK, HI, DC and territories stay out of the shipping region. */
export const LOWER_48_REGIONS = [
  "AL", "AZ", "AR", "CA", "CO", "CT", "DE", "FL", "GA", "ID", "IL", "IN", "IA", "KS", "KY", "LA",
  "ME", "MD", "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ", "NM", "NY", "NC", "ND",
  "OH", "OK", "OR", "PA", "RI", "SC", "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY",
] as const;

export function andersonOfferJsonLd(sku: AndersonSku, origin: string, pricesOn = false, buyable = false) {
  const product: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: sku.name,
    sku: sku.sku,
    gtin: sku.upc,
    image: `${origin}${sku.image.src}`,
    description: sku.hook,
    brand: { "@type": "Brand", name: sku.manufacturedWood ? "Anderson" : "Anderson Teak" },
  };
  if (!pricesOn) return product;
  product.offers = andersonMerchantOffer(sku, `${origin}${andersonProductPath(sku.sku)}`, sku.mapCents, buyable);
  return product;
}

/** Offer fields shared by the aisle product page and the shop product page. */
export function andersonMerchantOffer(
  sku: Pick<AndersonSku, "leadBusinessDays">,
  pageUrl: string,
  priceCents: number,
  buyable: boolean,
) {
  return {
    "@type": "Offer",
    url: pageUrl,
    priceCurrency: "USD",
    price: (priceCents / 100).toFixed(2),
    availability: buyable ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
    itemCondition: "https://schema.org/NewCondition",
    seller: { "@type": "Organization", name: "XV-AIsle" },
    shippingDetails: {
      "@type": "OfferShippingDetails",
      shippingRate: { "@type": "MonetaryAmount", value: "0", currency: "USD" },
      shippingDestination: {
        "@type": "DefinedRegion",
        addressCountry: "US",
        addressRegion: [...LOWER_48_REGIONS],
      },
      deliveryTime: {
        "@type": "ShippingDeliveryTime",
        handlingTime: {
          "@type": "QuantitativeValue",
          minValue: sku.leadBusinessDays ?? 2,
          maxValue: sku.leadBusinessDays ?? 2,
          unitCode: "DAY",
        },
        transitTime: {
          "@type": "QuantitativeValue",
          minValue: 3,
          maxValue: 5,
          unitCode: "DAY",
        },
      },
    },
    hasMerchantReturnPolicy: {
      "@type": "MerchantReturnPolicy",
      applicableCountry: "US",
      returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
      merchantReturnDays: 14,
      returnMethod: "https://schema.org/ReturnByMail",
      returnFees: "https://schema.org/ReturnFeesCustomerResponsibility",
    },
  };
}
