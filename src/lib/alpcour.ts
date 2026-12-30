/**
 * Alpcour Auto, Tools & Gear shelf. Shopper-facing facts only.
 * Cost and wholesale figures are never stored here.
 */

import { teakDestinationRefused, teakStreetLinesRefused } from "./teak-shopper-lines";
import { usStateCode, zipRegionCode } from "./us-region";

export { ALPCOUR_SKU_IDS, isAlpcourSku } from "./alpcour-ids";

export const ALPCOUR_BRAND = "Alpcour";
export const ALPCOUR_AISLE = "auto-tools-gear";

export const ALPCOUR_SHIPPING_LINE = "Shipping is included in the price.";

export const ALPCOUR_TIMING_LINE =
  "Ships from Bridgeport, CT. Leaves the warehouse in about 2 business days, then takes 1 to 5 business days to reach you. We ship this seat to the continental US only.";

export const ALPCOUR_DELIVERY_ESTIMATE =
  "Leaves the warehouse in about 2 business days, then takes 1 to 5 business days to reach you.";

export const ALPCOUR_RETURNS_LINE =
  "You can return it within 14 days of delivery. Contact us first to start a return. Unless it arrived damaged, defective or wrong, it must be unused and in its original packaging. You pay return shipping, unless your item arrived damaged, defective or wrong. Then we cover it. For a damaged or defective item, email us a photo within 7 days of delivery.";

export const ALPCOUR_RETURNS_FACT =
  "14 days from delivery. Contact us first to start a return. Unless it arrived damaged, defective or wrong, it must be unused and in its original packaging. You pay return shipping, unless your item arrived damaged, defective or wrong. Then we cover it. For a damaged or defective item, email us a photo within 7 days of delivery.";

export const ALPCOUR_SOLD_BY = "XV-AIsle";
export const ALPCOUR_SELLER_LINE = "Sold by XV-AIsle";
export const ALPCOUR_SHIPS_FROM = "Bridgeport, CT";
export const ALPCOUR_SHIPS_TO = "Continental US only";

export const ALPCOUR_CHECKOUT_CLOSED_LINE =
  "We're not taking orders yet, but we're happy to help in the meantime. Email us at {SUPPORT_EMAIL}.";

export const ALPCOUR_HANDLING_DAYS = [2, 2] as const;
export const ALPCOUR_TRANSIT_DAYS = [1, 5] as const;
export const ALPCOUR_FACTS_CHECKED_ON = "2026-12-29";

export const ALPCOUR_PHONE_LABEL = "Phone";
export const ALPCOUR_PHONE_ERROR = "Add a US phone number.";
export const ALPCOUR_DESTINATION_ERROR = "We ship this seat to the continental US only.";
export const ALPCOUR_PO_BOX_ERROR = "We can't ship this seat to PO boxes.";

const ALPCOUR_PO_BOX_LINE =
  /(?:\b(?:p\s*\.?\s*o\s*\.?\s*(?:box|b)|post\s+office\s+box)\b|^\s*box\s+\d+\b)/i;
const ALPCOUR_MILITARY_LINE = /\b(?:apo|fpo|dpo)\b/i;

function alpcourLineIsPoBox(line: string | null | undefined) {
  return typeof line === "string" && ALPCOUR_PO_BOX_LINE.test(line);
}

function alpcourLineIsMilitary(line: string | null | undefined) {
  return typeof line === "string" && ALPCOUR_MILITARY_LINE.test(line);
}

/** PO box on an otherwise deliverable street, not an APO/FPO/DPO line. */
function alpcourStreetIsPoBoxOnly(line1: string | null | undefined, line2: string | null | undefined) {
  if (!teakStreetLinesRefused([line1, line2])) return false;
  if (alpcourLineIsMilitary(line1) || alpcourLineIsMilitary(line2)) return false;
  return alpcourLineIsPoBox(line1) || alpcourLineIsPoBox(line2);
}

export type AlpcourSku = {
  sku: string;
  visible: boolean;
  name: string;
  shortTitle: string;
  priceCents: number;
  shippingCents: 0;
  blurb: string;
  description: string;
  benefits: readonly string[];
  specs: readonly string[];
  image: { src: string; width: 1000; height: 1000; alt: string };
};

export const ALPCOUR_SKUS: readonly AlpcourSku[] = [
  {
    sku: "APC-FSSABK",
    visible: true,
    name: "Alpcour Folding Stadium Seat with Armrests (Black)",
    shortTitle: "Folding Stadium Seat, Black",
    priceCents: 5995,
    shippingCents: 0,
    blurb: "Bring back support and armrests to the bleachers, then fold the seat up to carry it home.",
    description:
      "Bring back support and armrests to the bleachers, then fold the seat up to carry it home.",
    benefits: [
      "A padded seat, backrest and armrests give you a cushioned place to sit on hard bleachers and benches.",
      "The backrest stays upright, and bleacher hooks help hold the frame on compatible benches and bleachers.",
      "A cup holder and storage pockets keep your drink, phone and small items close by.",
    ],
    specs: [
      "Color: Black (UPC 850036463214)",
      "Open size: 21 in W x 17 in D x 18 in H. Folded size: Unknown",
      "Backrest: upright, does not recline",
      "Armrests: padded armrests",
      "Frame: folding alloy frame",
      "Fabric: Oxford fabric",
      "Bleacher attachment: bleacher hooks, for compatible bench and bleacher setups",
      "Storage: cup holder and storage pockets",
      "Folds for carrying and storage with closure buckles",
      "Use: meant for a supported bench or bleacher; not a freestanding ground chair. Venue rules on hooks and seat size vary, so check the event policy first.",
      "Weight limit: 440 lb per Alpcour",
      "Country of origin: Made in China",
      "Ships from: Bridgeport, CT",
      "Timing: Leaves the warehouse in about 2 business days, then takes 1 to 5 business days to reach you. We ship this seat to the continental US only. Shipping is included in the price.",
      "Returns: You can return it within 14 days of delivery. Contact us first to start a return. Unless it arrived damaged, defective or wrong, it must be unused and in its original packaging. You pay return shipping, unless your item arrived damaged, defective or wrong. Then we cover it. For a damaged or defective item, email us a photo within 7 days of delivery.",
    ],
    image: {
      src: "/alpcour/APC-FSSABK.webp",
      width: 1000,
      height: 1000,
      alt: "Alpcour Folding Stadium Seat with Armrests (Black)",
    },
  },
  {
    sku: "APC-RSSBK",
    visible: true,
    name: "Alpcour 6-Position Reclining Stadium Seat (Black)",
    shortTitle: "Reclining Stadium Seat, Black",
    priceCents: 5995,
    shippingCents: 0,
    blurb:
      "Pick your angle on the bleachers, from sitting upright to leaning farther back, with six recline positions.",
    description:
      "Pick your angle on the bleachers, from sitting upright to leaning farther back, with six recline positions.",
    benefits: [
      "The backrest adjusts through six positions, so you can sit more upright or lean farther back.",
      "A padded seat and backrest give you a cushioned place to sit on hard benches and bleachers.",
      "It folds flat for transport and has shoulder carry straps, plus a storage pocket for small items.",
    ],
    specs: [
      "Color: Black (UPC 850036463085)",
      "Open size: 21 in W x 14 in D x 17 in H. Folded size: Unknown",
      "Recline: 6 reclining positions",
      "Armrests: none",
      "Outer material: 600D polyester; reinforced anti-slip PVC underside",
      "Carry and storage: folds flat with shoulder carry straps; storage pocket",
      "Use: meant for a supported seating surface such as a bench or bleacher; not a freestanding camping chair. Venue rules vary, so check the stadium's seat-size and attachment policy before you go.",
      "Weight limit: 440 lb per Alpcour",
      "Country of origin: Made in China",
      "Ships from: Bridgeport, CT",
      "Timing: Leaves the warehouse in about 2 business days, then takes 1 to 5 business days to reach you. We ship this seat to the continental US only. Shipping is included in the price.",
      "Returns: You can return it within 14 days of delivery. Contact us first to start a return. Unless it arrived damaged, defective or wrong, it must be unused and in its original packaging. You pay return shipping, unless your item arrived damaged, defective or wrong. Then we cover it. For a damaged or defective item, email us a photo within 7 days of delivery.",
    ],
    image: {
      src: "/alpcour/APC-RSSBK.webp",
      width: 1000,
      height: 1000,
      alt: "Alpcour 6-Position Reclining Stadium Seat (Black)",
    },
  },
];

export function visibleAlpcourSkus(skus: readonly AlpcourSku[] = ALPCOUR_SKUS) {
  return skus.filter((sku) => sku.visible);
}

export function alpcourBySku(sku: string) {
  return visibleAlpcourSkus().find((item) => item.sku === sku);
}

export function alpcourCents(productId: string | null | undefined) {
  const sku = productId ? alpcourBySku(productId) : undefined;
  return sku ? sku.priceCents : null;
}

export function alpcourProductPath(sku: string) {
  return `/shop/${sku}`;
}

export function alpcourSitemapPaths() {
  return visibleAlpcourSkus().map((item) => alpcourProductPath(item.sku));
}

export function formatAlpcourPrice(cents: number) {
  return `$${(cents / 100).toFixed(2)}`;
}

export function alpcourPublicBlob(sku: AlpcourSku) {
  return [sku.name, sku.shortTitle, sku.blurb, sku.description, ...sku.benefits, ...sku.specs, sku.image.alt].join("\n");
}

/** Digits-only US number, or null when the value is not a valid US phone. */
export function normalizeUsPhone(raw: string | null | undefined) {
  const digits = (raw ?? "").replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("1")) return digits.slice(1);
  if (digits.length === 10) return digits;
  return null;
}

export function alpcourPhoneIssue(raw: string | null | undefined, required: boolean) {
  if (!required) return null;
  if (!normalizeUsPhone(raw)) return ALPCOUR_PHONE_ERROR;
  return null;
}

/** Continental US plus DC. Reuses the Anderson Teak destination rules, including ZIP and street checks. */
export function alpcourDestinationIssue(input: {
  country?: string | null;
  region?: string | null;
  postal?: string | null;
  line1?: string | null;
  line2?: string | null;
}) {
  const country = input.country ?? "US";
  const region = input.region ?? "";
  const postal = input.postal ?? "";
  const streetRefused = teakStreetLinesRefused([input.line1, input.line2]);
  const destinationRefused = teakDestinationRefused(country, region, postal, "");
  const zipState = zipRegionCode(postal);
  const typed = usStateCode(region);
  const zipMismatch = Boolean(zipState && typed && zipState !== typed);
  if (!streetRefused && !destinationRefused && !zipMismatch) return null;
  if (!destinationRefused && !zipMismatch && alpcourStreetIsPoBoxOnly(input.line1, input.line2)) {
    return ALPCOUR_PO_BOX_ERROR;
  }
  return ALPCOUR_DESTINATION_ERROR;
}
