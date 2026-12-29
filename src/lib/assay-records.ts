/**
 * Phase 1 assay source of truth for the live InStock SKUs.
 * Facts come from the Dec 26, 2026 assay ledger. Unconfirmed fields stay "Unknown".
 * Shopper overlay and ledger copy stay without brand hype and keep Unknown values.
 */

export const ASSAY_CHECKED_AT = "2026-12-26T22:45:00-05:00";
export const ASSAY_CHECKED_ON = "2026-12-26";
export const ASSAY_PRICE_STOCK_EXPIRES_ON = "2027-01-02";
export const ASSAY_LEAD_TIME_EXPIRES_ON = "2027-01-09";
export const ASSAY_MAKER_EXPIRES_ON = "2027-01-25";

/**
 * Mon Dec 28, 2026 supplier re-check. KC-033 and TVL-059 stay on the Dec 26
 * stamps until maker MAP confirmation. Price and stock expiry is checked_at + 7 days.
 */
export const ASSAY_PRICE_STOCK_RECHECK: Readonly<
  Record<string, { checkedAt: string; priceStockExpiresAt: string }>
> = {
  "LS-024": { checkedAt: "2026-12-28T19:20:03-05:00", priceStockExpiresAt: "2027-01-04T19:20:03-05:00" },
  "CT-4320": { checkedAt: "2026-12-28T19:20:09-05:00", priceStockExpiresAt: "2027-01-04T19:20:09-05:00" },
  "TB-020MS": { checkedAt: "2026-12-28T19:20:21-05:00", priceStockExpiresAt: "2027-01-04T19:20:21-05:00" },
  "DS-3026": { checkedAt: "2026-12-28T19:20:27-05:00", priceStockExpiresAt: "2027-01-04T19:20:27-05:00" },
  "TBF-5080R": { checkedAt: "2026-12-28T19:20:33-05:00", priceStockExpiresAt: "2027-01-04T19:20:33-05:00" },
  "PL-001": { checkedAt: "2026-12-28T19:20:39-05:00", priceStockExpiresAt: "2027-01-04T19:20:39-05:00" },
  "AD-CP36": { checkedAt: "2026-12-28T19:20:10-05:00", priceStockExpiresAt: "2027-01-04T19:20:10-05:00" },
  "AD-CP42": { checkedAt: "2026-12-28T19:20:10-05:00", priceStockExpiresAt: "2027-01-04T19:20:10-05:00" },
  "AD-FCXL": { checkedAt: "2026-12-28T19:20:11-05:00", priceStockExpiresAt: "2027-01-04T19:20:11-05:00" },
  "AD-RALG": { checkedAt: "2026-12-28T19:20:11-05:00", priceStockExpiresAt: "2027-01-04T19:20:11-05:00" },
  "AD-RE42": { checkedAt: "2026-12-28T19:20:12-05:00", priceStockExpiresAt: "2027-01-04T19:20:12-05:00" },
  "AD-RBLG": { checkedAt: "2026-12-28T19:20:12-05:00", priceStockExpiresAt: "2027-01-04T19:20:12-05:00" },
  "EL-HC-CAKE": { checkedAt: "2026-12-28T19:20:43-05:00", priceStockExpiresAt: "2027-01-04T19:20:43-05:00" },
  "EL-HC-CUP": { checkedAt: "2026-12-28T19:20:14-05:00", priceStockExpiresAt: "2027-01-04T19:20:14-05:00" },
  "EL-HC-GABLE": { checkedAt: "2026-12-28T19:20:14-05:00", priceStockExpiresAt: "2027-01-04T19:20:14-05:00" },
  "EL-HC-BUNDLE": { checkedAt: "2026-12-28T19:20:14-05:00", priceStockExpiresAt: "2027-01-04T19:20:14-05:00" },
  "EL-LP-CAKE": { checkedAt: "2026-12-28T19:20:14-05:00", priceStockExpiresAt: "2027-01-04T19:20:14-05:00" },
  "EL-LD-GIRL": { checkedAt: "2026-12-28T19:20:14-05:00", priceStockExpiresAt: "2027-01-04T19:20:14-05:00" },
  "EL-LD-BOY": { checkedAt: "2026-12-28T19:20:14-05:00", priceStockExpiresAt: "2027-01-04T19:20:14-05:00" },
};

export function assayPriceStockStamp(sku: string) {
  return (
    ASSAY_PRICE_STOCK_RECHECK[sku] ?? {
      checkedAt: ASSAY_CHECKED_AT,
      priceStockExpiresAt: ASSAY_PRICE_STOCK_EXPIRES_ON,
    }
  );
}

export const ASSAY_LEDGER_FOOTER =
  "Facts checked against maker records on Dec 26, 2026. Every claim is sourced, never guessed.";
export const ASSAY_PAUSED_CTA = "Paused while re-verifying";
export const ASSAY_PAUSED_STAMP = "Paused while re-verifying";
export const ASSAY_REVERIFY_GRACE_MS = 72 * 60 * 60 * 1000;

export function assayReverifyStamp(checkedOn = ASSAY_CHECKED_ON) {
  const month = Number(checkedOn.slice(5, 7));
  const day = Number(checkedOn.slice(8, 10));
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `Re-verifying (last checked ${months[month - 1]} ${day})`;
}

export const ASSAY_PAUSED_CHECKOUT =
  "This item is paused while we re-check its facts. Please check back soon.";

export type AssayLedgerStatus = "VERIFIED" | "Needs review";
export type AssayLiveStatus = "VERIFIED" | "Needs review" | "re_verifying" | "paused";

export type AssayExpiresAt = {
  price_stock: string;
  lead_time: string;
  maker_materials_returns_safety: string;
};

export type AssayOverlay = {
  makerOrigin: string;
  materialsLabel: "Materials & Timing" | "Materials & Returns";
  materialsTiming: string;
  skipIf: string;
  stamp: string;
};

export type AssayLedgerCopy = {
  maker: string;
  builtFrom: string;
  shipsFrom: string;
  timing: string;
  returns: string;
  lastVerified: string;
  skipIf: string;
};

export type AssayRecord = {
  sku: string;
  title: string;
  ledgerStatus: AssayLedgerStatus;
  needsReviewReasons: readonly string[];
  maker: string;
  shipFrom: string;
  materials: string;
  dimensions: string;
  priceCents: number;
  shippingIncluded: true;
  leadTime: string;
  returnWindow: string;
  returnAddressConfirmed: boolean;
  prop65CpscStatus: string;
  checkedAt: string;
  expiresAt: AssayExpiresAt;
  overlay: AssayOverlay;
  ledger: AssayLedgerCopy;
};

const EXPIRES: AssayExpiresAt = {
  price_stock: ASSAY_PRICE_STOCK_EXPIRES_ON,
  lead_time: ASSAY_LEAD_TIME_EXPIRES_ON,
  maker_materials_returns_safety: ASSAY_MAKER_EXPIRES_ON,
};

function expiresForSku(sku: string): AssayExpiresAt {
  return { ...EXPIRES, price_stock: assayPriceStockStamp(sku).priceStockExpiresAt };
}

const ANDERSON_OVERLAY_ORIGIN = "Anderson Teak · Ships from US warehouse (made in Indonesia)";
const STAMP_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function stampMonthDay(iso: string) {
  const month = Number(iso.slice(5, 7));
  const day = Number(iso.slice(8, 10));
  return `${STAMP_MONTHS[month - 1]} ${day}`;
}

function andersonStamp(sku: string) {
  const stamp = assayPriceStockStamp(sku);
  return `Checked ${stampMonthDay(stamp.checkedAt)} · Valid until ${stampMonthDay(stamp.priceStockExpiresAt)}`;
}
const ANDERSON_LEDGER_MAKER = "Anderson Teak (made in Indonesia)";
const ANDERSON_LEDGER_SHIPS = "Anderson Teak's US warehouse";
const ANDERSON_LEDGER_RETURNS =
  "14 days from delivery (unassembled and in the original box; you pay return shipping). For a damaged or defective item, email us a photo within 7 days of delivery.";
const ANDERSON_LEDGER_VERIFIED =
  "Dec 26, 2026 (supplier spec sheet and written terms; Prop 65 wood-dust warning applies; 0 safety recalls)";
const ANDERSON_PROP65 =
  "Prop 65 wood-dust warning on the box. CPSC checked 2026-12-26: 0 recalls for Anderson Teak.";
const ANDERSON_RETURN_WINDOW =
  "Store window: 14 days from delivery, unassembled and in the original box. US street return address confirmed.";
const ANDERSON_NEEDS: readonly string[] = [];

const AD_OVERLAY_ORIGIN = "American Dog · Made and shipped from Denver, CO";
const AD_STAMP = "Needs review · US return address pending";
const AD_LEDGER_MAKER = "American Dog (made in Denver, CO)";
const AD_LEDGER_SHIPS = "Denver, CO";
const AD_LEDGER_TIMING =
  "5 to 7 business days processing, plus an estimated 3 to 5 business days US shipping. Shipping is included in the price.";
const AD_LEDGER_RETURNS =
  "14 days from delivery (original packaging and box required). For a damaged or defective item, email us a photo within 7 days of delivery. US return address: Unknown (provided after return approval).";
const AD_LEDGER_VERIFIED =
  "Dec 26, 2026 (live maker product data and written terms; Prop 65: Unknown; 0 safety recalls)";
const AD_PROP65 = 'Prop 65: "Unknown". CPSC checked 2026-12-26: 0 recalls for American Dog.';
const AD_RETURN_WINDOW =
  "Store window: 14 days from delivery, original packaging and box required. US street return address: Unknown.";
const AD_NEEDS = [
  "Confirmed non-PO-box US street return address missing. The maker gives the return address only after prior approval.",
] as const;
const AD_MATERIALS_PAD =
  "Outer cover 1680D Nylon Ballistic (removable, machine washable); inner liner 420D mattress; poly fiber comfort filling; zipper closure. Made in Denver, CO.";
const AD_MATERIALS_ARMOR =
  "Outer cover rugged 1680D Nylon Ballistic; 1680D Nylon Ballistic bottom with non-skid strips; mattress proprietary blend of shredded memory foam and prime foam. Made in Denver, CO.";

const EL_OVERLAY_ORIGIN = "Elaverix Party Studio · Handmade to order (US studio)";
const EL_STAMP = "Needs review · US return address pending";
const EL_LEDGER_MAKER = "Elaverix Party Studio (handmade to order)";
const EL_LEDGER_SHIPS = "Elaverix Party Studio (US studio)";
const EL_LEDGER_TIMING =
  "Made to order in 5 to 7 business days (optional +$25.99 rush in low season); carrier transit days: Unknown. Shipping is included in the price.";
const EL_LEDGER_RETURNS =
  "Damaged or wrong items only, reported within 24 hours of delivery confirmation (overrides our 14-day return window). US return address: Unknown.";
const EL_LEDGER_VERIFIED =
  "Dec 26, 2026 (live maker feed and written terms; Prop 65: Unknown; 0 safety recalls; decorative piece, not a toy or edible)";
const EL_PROP65 = 'Prop 65: "Unknown". CPSC checked 2026-12-26: 0 recalls for Elaverix. Decorative, not a toy.';
const EL_RETURN_WINDOW =
  "Damaged or wrong items only, reported within 24 hours of delivery confirmation. US street return address: Unknown.";
const EL_NEEDS = [
  "Confirmed non-PO-box US street return address or return route missing.",
] as const;
const EL_LEAD = 'Made to order in 5 to 7 business days, then shipping time on top. Transit days: "Unknown".';

function anderson(partial: {
  sku: string;
  title: string;
  materials: string;
  dimensions: string;
  priceCents: number;
  leadTime: string;
  overlayMaterials: string;
  overlaySkip: string;
  ledgerBuilt: string;
  ledgerTiming: string;
  ledgerSkip: string;
  lastVerified?: string;
}): AssayRecord {
  return {
    sku: partial.sku,
    title: partial.title,
    ledgerStatus: "VERIFIED",
    needsReviewReasons: ANDERSON_NEEDS,
    maker: "Anderson Teak",
    shipFrom: "Anderson Teak's US warehouse",
    materials: partial.materials,
    dimensions: partial.dimensions,
    priceCents: partial.priceCents,
    shippingIncluded: true,
    leadTime: partial.leadTime,
    returnWindow: ANDERSON_RETURN_WINDOW,
    returnAddressConfirmed: true,
    prop65CpscStatus: ANDERSON_PROP65,
    checkedAt: assayPriceStockStamp(partial.sku).checkedAt,
    expiresAt: expiresForSku(partial.sku),
    overlay: {
      makerOrigin: ANDERSON_OVERLAY_ORIGIN,
      materialsLabel: "Materials & Timing",
      materialsTiming: partial.overlayMaterials,
      skipIf: partial.overlaySkip,
      stamp: andersonStamp(partial.sku),
    },
    ledger: {
      maker: ANDERSON_LEDGER_MAKER,
      builtFrom: partial.ledgerBuilt,
      shipsFrom: ANDERSON_LEDGER_SHIPS,
      timing: partial.ledgerTiming,
      returns: ANDERSON_LEDGER_RETURNS,
      lastVerified: partial.lastVerified ?? ANDERSON_LEDGER_VERIFIED,
      skipIf: partial.ledgerSkip,
    },
  };
}

function americanDog(partial: {
  sku: string;
  title: string;
  materials: string;
  dimensions: string;
  priceCents: number;
  overlayMaterials: string;
  overlaySkip: string;
  ledgerBuilt: string;
  ledgerSkip: string;
}): AssayRecord {
  return {
    sku: partial.sku,
    title: partial.title,
    ledgerStatus: "Needs review",
    needsReviewReasons: AD_NEEDS,
    maker: "American Dog",
    shipFrom: "Denver, CO",
    materials: partial.materials,
    dimensions: partial.dimensions,
    priceCents: partial.priceCents,
    shippingIncluded: true,
    leadTime: "5 to 7 business days processing, plus 3 to 5 business days carrier transit.",
    returnWindow: AD_RETURN_WINDOW,
    returnAddressConfirmed: false,
    prop65CpscStatus: AD_PROP65,
    checkedAt: assayPriceStockStamp(partial.sku).checkedAt,
    expiresAt: expiresForSku(partial.sku),
    overlay: {
      makerOrigin: AD_OVERLAY_ORIGIN,
      materialsLabel: "Materials & Timing",
      materialsTiming: partial.overlayMaterials,
      skipIf: partial.overlaySkip,
      stamp: AD_STAMP,
    },
    ledger: {
      maker: AD_LEDGER_MAKER,
      builtFrom: partial.ledgerBuilt,
      shipsFrom: AD_LEDGER_SHIPS,
      timing: AD_LEDGER_TIMING,
      returns: AD_LEDGER_RETURNS,
      lastVerified: AD_LEDGER_VERIFIED,
      skipIf: partial.ledgerSkip,
    },
  };
}

const ALPCOUR_CHECKED_AT = "2026-12-29T09:45:00-05:00";
const ALPCOUR_EXPIRES: AssayExpiresAt = {
  price_stock: "2027-01-05",
  lead_time: "2027-01-12",
  maker_materials_returns_safety: "2027-01-28",
};
const ALPCOUR_STAMP = "Checked Dec 29 · Valid until Jan 5";
const ALPCOUR_LEAD =
  "About 2 business days handling, then 1 to 5 business days transit. Continental US only.";
const ALPCOUR_RETURN_WINDOW =
  "Store window: 14 days from delivery, unused and in the original packaging unless damaged, defective or wrong. US street return address confirmed.";
const ALPCOUR_PROP65 = 'Prop 65: "Unknown". CPSC checked 2026-12-29: 0 recalls for Alpcour.';
const ALPCOUR_LEDGER_RETURNS =
  "14 days from delivery. Contact us first to start a return. Unless it arrived damaged, defective or wrong, it must be unused and in its original packaging. You pay return shipping, unless your item arrived damaged, defective or wrong. Then we cover it. For a damaged or defective item, email us a photo within 7 days of delivery.";
const ALPCOUR_LEDGER_TIMING =
  "Leaves the warehouse in about 2 business days, then takes 1 to 5 business days to reach you. We ship this seat to the continental US only. Shipping is included in the price.";

function alpcour(partial: {
  sku: string;
  title: string;
  materials: string;
  dimensions: string;
  overlayMaterials: string;
  overlaySkip: string;
  ledgerBuilt: string;
  ledgerSkip: string;
  lastVerified: string;
}): AssayRecord {
  return {
    sku: partial.sku,
    title: partial.title,
    ledgerStatus: "VERIFIED",
    needsReviewReasons: [],
    maker: "Alpcour",
    shipFrom: "Bridgeport, CT",
    materials: partial.materials,
    dimensions: partial.dimensions,
    priceCents: 5995,
    shippingIncluded: true,
    leadTime: ALPCOUR_LEAD,
    returnWindow: ALPCOUR_RETURN_WINDOW,
    returnAddressConfirmed: true,
    prop65CpscStatus: ALPCOUR_PROP65,
    checkedAt: ALPCOUR_CHECKED_AT,
    expiresAt: ALPCOUR_EXPIRES,
    overlay: {
      makerOrigin: "Alpcour · Ships from Bridgeport, CT",
      materialsLabel: "Materials & Timing",
      materialsTiming: partial.overlayMaterials,
      skipIf: partial.overlaySkip,
      stamp: ALPCOUR_STAMP,
    },
    ledger: {
      maker: "Alpcour",
      builtFrom: partial.ledgerBuilt,
      shipsFrom: "Bridgeport, CT",
      timing: ALPCOUR_LEDGER_TIMING,
      returns: ALPCOUR_LEDGER_RETURNS,
      lastVerified: partial.lastVerified,
      skipIf: partial.ledgerSkip,
    },
  };
}

function elaverix(partial: {
  sku: string;
  title: string;
  materials: string;
  dimensions: string;
  priceCents: number;
  overlayMaterials: string;
  overlaySkip: string;
  ledgerBuilt: string;
  ledgerSkip: string;
  lastVerified?: string;
}): AssayRecord {
  return {
    sku: partial.sku,
    title: partial.title,
    ledgerStatus: "Needs review",
    needsReviewReasons: EL_NEEDS,
    maker: "Elaverix Party Studio",
    shipFrom: "Elaverix Party Studio (US studio)",
    materials: partial.materials,
    dimensions: partial.dimensions,
    priceCents: partial.priceCents,
    shippingIncluded: true,
    leadTime: EL_LEAD,
    returnWindow: EL_RETURN_WINDOW,
    returnAddressConfirmed: false,
    prop65CpscStatus: EL_PROP65,
    checkedAt: assayPriceStockStamp(partial.sku).checkedAt,
    expiresAt: expiresForSku(partial.sku),
    overlay: {
      makerOrigin: EL_OVERLAY_ORIGIN,
      materialsLabel: "Materials & Returns",
      materialsTiming: partial.overlayMaterials,
      skipIf: partial.overlaySkip,
      stamp: EL_STAMP,
    },
    ledger: {
      maker: EL_LEDGER_MAKER,
      builtFrom: partial.ledgerBuilt,
      shipsFrom: EL_LEDGER_SHIPS,
      timing: EL_LEDGER_TIMING,
      returns: EL_LEDGER_RETURNS,
      lastVerified: partial.lastVerified ?? EL_LEDGER_VERIFIED,
      skipIf: partial.ledgerSkip,
    },
  };
}

export const ASSAY_RECORDS: readonly AssayRecord[] = [
  anderson({
    sku: "KC-033",
    title: "Aston Kitchen Cart",
    materials: "Manufactured wood frame and counter with a brown oak PVC laminate top. Country of manufacture: Indonesia.",
    dimensions: '33.5"W x 17.7"D x 34.4"H',
    priceCents: 35400,
    leadTime: "About 2 business days handling, then 3 to 5 business days transit.",
    overlayMaterials: "Manufactured wood, brown oak PVC top · ~2d handling + 3 to 5d ship",
    overlaySkip: "You want solid teak or zero assembly; indoor manufactured wood.",
    ledgerBuilt: 'Manufactured wood frame and counter with a brown oak PVC laminate top (33.5" W x 17.7" D x 34.4" H)',
    ledgerTiming:
      "Leaves the warehouse in about 2 business days, then takes an estimated 3 to 5 business days in US transit. Shipping is included in the price (continental US).",
    ledgerSkip:
      "You want solid teak wood, zero assembly, or delivery to Alaska, Hawaii, or Puerto Rico. This indoor cart is manufactured wood with a PVC laminate top and requires assembly.",
  }),
  anderson({
    sku: "LS-024",
    title: 'Teak Lazy Susan, 24"',
    materials: "Teak wood with a smooth, sanded natural finish. Country of manufacture: Indonesia.",
    dimensions: '24"W x 24"D x 1.5"H',
    priceCents: 30000,
    leadTime: "About 5 business days handling, then 3 to 5 business days transit.",
    overlayMaterials: 'Teak wood, natural sanded finish (24") · ~5d handling + 3 to 5d ship',
    overlaySkip: "You need fast shipping this week or have a narrow table.",
    ledgerBuilt: 'Teak wood with a smooth, sanded natural finish (24" W x 24" D x 1.5" H)',
    ledgerTiming:
      "Leaves the warehouse in about 5 business days, then takes an estimated 3 to 5 business days in US transit. Shipping is included in the price (continental US).",
    ledgerSkip:
      "You need delivery this week or have a narrow dining table. This 24-inch teak turntable takes about 5 business days to leave the warehouse before transit.",
  }),
  anderson({
    sku: "CT-4320",
    title: "Bodrum Coffee Table",
    materials:
      "Manufactured wood frame with synthetic rattan doors and a Beaufort oak paper foil finish. Country of manufacture: Indonesia.",
    dimensions: '43"W x 20"D x 17"H',
    priceCents: 30700,
    leadTime: "About 2 business days handling, then 3 to 5 business days transit.",
    overlayMaterials: "Manufactured wood, oak paper foil, synthetic rattan · ~2d + 3 to 5d ship",
    overlaySkip: "You want solid teak or zero assembly; indoor foil-finish wood.",
    ledgerBuilt:
      'Manufactured wood frame with a Beaufort oak paper foil finish and synthetic rattan drawer fronts (43" W x 20" D x 17" H)',
    ledgerTiming:
      "Leaves the warehouse in about 2 business days, then takes an estimated 3 to 5 business days in US transit. Shipping is included in the price (continental US).",
    ledgerSkip:
      "You want solid teak wood, outdoor furniture, or zero assembly. This indoor table is manufactured wood with a paper foil finish and requires assembly.",
  }),
  anderson({
    sku: "TVL-059",
    title: 'Altus 59" TV Stand',
    materials:
      "Manufactured wood frame, metal legs, tempered glass with blue LED. Not teak. Country of manufacture: Indonesia. No anti-tip or wall-anchor kit included.",
    dimensions: '59"W x 16.5"D x 17.7"H',
    priceCents: 37500,
    leadTime: "About 2 business days handling, then 3 to 5 business days transit.",
    overlayMaterials: "Manufactured wood (high gloss), metal, glass · ~2d + 3 to 5d ship",
    overlaySkip: "You want solid wood or an included anti-tip wall-anchor kit.",
    ledgerBuilt:
      'Manufactured wood frame with a light grey high-gloss finish, metal legs, and tempered glass with blue LED lighting (59" W x 16.5" D x 17.7" H)',
    ledgerTiming:
      "Leaves the warehouse in about 2 business days, then takes an estimated 3 to 5 business days in US transit. Shipping is included in the price (continental US).",
    ledgerSkip:
      "You want solid wood, zero assembly, or an included wall-anchor kit. This indoor stand is manufactured wood (not teak) and does not include an anti-tip or wall-anchor kit.",
    lastVerified:
      "Dec 26, 2026 (supplier spec sheet and written terms; Prop 65 wood-dust warning applies; no anti-tip or wall-anchor kit included; 0 safety recalls)",
  }),
  anderson({
    sku: "TB-020MS",
    title: 'Bahama Teak Mini Side Table, 20"',
    materials: "Teak wood with a smooth, sanded natural finish. Country of manufacture: Indonesia.",
    dimensions: '20"W x 20"D x 16"H',
    priceCents: 17500,
    leadTime: "About 5 business days handling, then 3 to 5 business days transit.",
    overlayMaterials: 'Teak wood, natural sanded finish (16" H) · ~5d handling + 3 to 5d ship',
    overlaySkip: "You need a taller side table or fast delivery this week.",
    ledgerBuilt: 'Teak wood with a smooth, sanded natural finish (20" W x 20" D x 16" H)',
    ledgerTiming:
      "Leaves the warehouse in about 5 business days, then takes an estimated 3 to 5 business days in US transit. Shipping is included in the price (continental US).",
    ledgerSkip:
      "You need a taller sofa-arm table or fast delivery this week. At 16 inches tall, this is a low side table, and it takes about 5 business days to leave the warehouse.",
  }),
  anderson({
    sku: "DS-3026",
    title: "Amalfi Teak Side Table",
    materials: "Teak wood treated with a water-based sealer. Country of manufacture: Indonesia.",
    dimensions: '18"W x 22"D x 16.5"H',
    priceCents: 25000,
    leadTime: "About 5 business days handling, then 3 to 5 business days transit.",
    overlayMaterials: 'Teak wood, water-based sealer (16.5" H) · ~5d handling + 3 to 5d ship',
    overlaySkip: "You need a tall end table or fast delivery this week.",
    ledgerBuilt: 'Teak wood treated with a water-based sealer (18" W x 22" D x 16.5" H)',
    ledgerTiming:
      "Leaves the warehouse in about 5 business days, then takes an estimated 3 to 5 business days in US transit. Shipping is included in the price (continental US).",
    ledgerSkip:
      "You need a tall bedside table or rush shipping. This compact teak table stands 16.5 inches high and takes about 5 business days to leave the warehouse.",
  }),
  anderson({
    sku: "TBF-5080R",
    title: 'Montage Teak Folding Table, 20" Round',
    materials: "Leftover premium teak wood treated with a water-based sealer. Country of manufacture: Indonesia.",
    dimensions: '20"W x 20"D x 20"H',
    priceCents: 25000,
    leadTime: "About 5 business days handling, then 3 to 5 business days transit.",
    overlayMaterials: 'Teak wood, water-based sealer (20" round) · ~5d handling + 3 to 5d ship',
    overlaySkip: "You need a large table or fast delivery this week.",
    ledgerBuilt: 'Leftover premium teak wood treated with a water-based sealer (20" W x 20" D x 20" H)',
    ledgerTiming:
      "Leaves the warehouse in about 5 business days, then takes an estimated 3 to 5 business days in US transit. Shipping is included in the price (continental US).",
    ledgerSkip:
      "You need a full-size dining table or delivery within a few days. This is a compact 20-inch folding side table that takes about 5 business days to leave the warehouse.",
  }),
  anderson({
    sku: "PL-001",
    title: 'Teak Planter Box, 18"',
    materials: "Leftover premium teak wood treated with a water-based sealer. Country of manufacture: Indonesia.",
    dimensions: '18"W x 18"D x 19"H',
    priceCents: 32000,
    leadTime: "About 5 business days handling, then 3 to 5 business days transit.",
    overlayMaterials: 'Teak wood, water-based sealer (18" x 18" x 19") · ~5d + 3 to 5d ship',
    overlaySkip: "You want a lightweight plastic pot or fast shipping this week.",
    ledgerBuilt: 'Leftover premium teak wood treated with a water-based sealer (18" W x 18" D x 19" H)',
    ledgerTiming:
      "Leaves the warehouse in about 5 business days, then takes an estimated 3 to 5 business days in US transit. Shipping is included in the price (continental US).",
    ledgerSkip:
      "You want a lightweight plastic pot or fast shipping this week. This 18-inch wood planter takes about 5 business days to leave the warehouse before transit.",
  }),
  americanDog({
    sku: "AD-CP36",
    title: 'American Dog Armor 36" Crate Pad, Black',
    materials: AD_MATERIALS_PAD,
    dimensions: '36" x 24" x 1.5"',
    priceCents: 9500,
    overlayMaterials: '1680D ballistic nylon, 1.5" crate pad · 5 to 7d proc + 3 to 5d ship',
    overlaySkip: "You want a thick plush bed or fast delivery this week.",
    ledgerBuilt:
      'Removable, machine-washable 1680D nylon ballistic outer cover, 420D inner mattress liner, poly fiber comfort filling, and hidden zipper closure (36" x 24" x 1.5", Black)',
    ledgerSkip:
      "You need a thick plush mattress or delivery this week. This is a low-profile 1.5-inch crate pad with rugged nylon fabric, and it takes 5 to 7 business days to process before shipping.",
  }),
  americanDog({
    sku: "AD-CP42",
    title: 'American Dog Armor 42" Crate Pad, Camel',
    materials: AD_MATERIALS_PAD,
    dimensions: '42" x 28" x 1.5"',
    priceCents: 11500,
    overlayMaterials: '1680D ballistic nylon, 42" x 28" x 1.5" · 5 to 7d proc + 3 to 5d ship',
    overlaySkip: 'Your crate is under 42" x 28" or you need fast shipping this week.',
    ledgerBuilt:
      'Removable, machine-washable 1680D nylon ballistic outer cover, 420D inner mattress liner, poly fiber comfort filling, and hidden zipper closure (42" x 28" x 1.5", Camel)',
    ledgerSkip:
      "Your crate is smaller than 42 by 28 inches, or you need delivery this week. This is a rugged 1.5-inch crate pad with 5 to 7 business days processing before shipping.",
  }),
  americanDog({
    sku: "AD-FCXL",
    title: "American Dog Furvana Cloud Bolstered Dog Bed, XL Black",
    materials:
      "Outer cover soft minky rose fleece; 1680D Nylon Ballistic bottom with non-skid strip; bolsters filled with up-cycled prime foam; mattress up-cycled fiber fill. Made in Denver, CO.",
    dimensions: '42" x 32"; height "Unknown"',
    priceCents: 13900,
    overlayMaterials: "Minky fleece top, nylon bottom (height: Unknown) · 5 to 7d + 3 to 5d",
    overlaySkip: "You need a waterproof outdoor top, exact height, or fast shipping.",
    ledgerBuilt:
      'Soft minky rose fleece outer cover, 1680D nylon ballistic bottom with non-skid strip, up-cycled prime foam bolsters, and up-cycled fiber mattress (42" x 32", Black; height: Unknown)',
    ledgerSkip:
      "You want a waterproof nylon top for outdoor use, need an exact bed height before buying (height is Unknown), or need delivery this week.",
  }),
  americanDog({
    sku: "AD-RALG",
    title: "American Dog Armor Round Dog Bed, Large Black",
    materials: AD_MATERIALS_ARMOR,
    dimensions: 'Large (37"); height "Unknown"',
    priceCents: 16500,
    overlayMaterials: "1680D ballistic nylon, ortho foam (height: Unknown) · 5 to 7d + 3 to 5d",
    overlaySkip: "You want a soft fleece top, exact height, or fast delivery this week.",
    ledgerBuilt:
      'Rugged 1680D nylon ballistic outer cover and non-skid bottom, with a shredded memory foam and prime foam orthopedic mattress (Large 37" round, Black; height: Unknown)',
    ledgerSkip:
      "You want a plush fleece top, need an exact bed height listed before buying (height is Unknown), or need fast shipping this week.",
  }),
  americanDog({
    sku: "AD-RE42",
    title: 'American Dog Armor Rectangle Dog Bed, Large 42" Black',
    materials: AD_MATERIALS_ARMOR,
    dimensions: '42" x 28" x 4.5"',
    priceCents: 19000,
    overlayMaterials: '1680D ballistic nylon, 42" x 28" x 4.5" ortho · 5 to 7d + 3 to 5d ship',
    overlaySkip: "Your dog wants bolster walls, soft fleece, or fast shipping.",
    ledgerBuilt:
      'Rugged 1680D nylon ballistic outer cover and non-skid bottom, with a shredded memory foam and prime foam orthopedic mattress (42" x 28" x 4.5", Black)',
    ledgerSkip:
      "Your dog prefers raised bolster walls or soft fleece fabric, or you need delivery this week. This flat 4.5-inch nylon bed takes 5 to 7 business days to process before shipping.",
  }),
  americanDog({
    sku: "AD-RBLG",
    title: "American Dog Armor Round Bolstered Dog Bed, Large Charcoal",
    materials:
      "Outer cover rugged 1680D Nylon Ballistic; 1680D Nylon Ballistic bottom with non-skid strips; bolsters filled with upcycled prime foam; mattress proprietary blend of shredded memory foam and prime foam. Made in Denver, CO.",
    dimensions: 'Large, 37" outer diameter, 30" inner diameter; height "Unknown"',
    priceCents: 22500,
    overlayMaterials: '1680D nylon, foam bolsters (30" inner, height: Unknown) · 5 to 7d + 3 to 5d',
    overlaySkip: 'Your dog needs over 30" inner space, exact height, or fast shipping.',
    ledgerBuilt:
      'Rugged 1680D nylon ballistic outer cover and non-skid bottom, up-cycled prime foam bolsters, and a shredded memory foam and prime foam orthopedic mattress (37" outer / 30" inner diameter, Charcoal; height: Unknown)',
    ledgerSkip:
      "Your dog needs more than 30 inches of inner stretch space, you need an exact bed height before buying (height is Unknown), or you need fast delivery this week.",
  }),
  elaverix({
    sku: "EL-HC-CAKE",
    title: "One Happy Camper Personalized 3D Shaker Cake Topper",
    materials: "Paper, layered cardstock, sequins, acetate, food-safe clear stake.",
    dimensions: 'About 8" x 8", fully assembled',
    priceCents: 3499,
    overlayMaterials: "Layered cardstock, acetate shaker · Damaged or wrong only (24h)",
    overlaySkip: "You need change-of-mind returns or overnight delivery (5 to 7d make).",
    ledgerBuilt:
      'Layered cardstock, paper, loose sequins, sealed acetate window, and a food-safe clear stake (about 8" x 8", fully assembled)',
    ledgerSkip:
      "You need a returnable item for change of mind or last-minute delivery without rush processing. Personalized to order, decorative only, and non-returnable unless damaged or wrong.",
  }),
  elaverix({
    sku: "EL-HC-CUP",
    title: "One Happy Camper Woodland Cupcake Toppers, Set of 14",
    materials: "Premium paper, layered cardstock.",
    dimensions: '"Unknown"',
    priceCents: 2799,
    overlayMaterials: "Layered cardstock (14 pcs, size: Unknown) · Damaged/wrong only (24h)",
    overlaySkip: "You want custom names, exact inch specs, or change-of-mind returns.",
    ledgerBuilt: "Premium paper and layered cardstock (set of 14; exact dimensions: Unknown, sized for standard cupcakes)",
    ledgerSkip:
      "You want custom names on each topper, need exact inch dimensions (dimensions: Unknown), or need change-of-mind returns. Made to order in 5 to 7 business days.",
  }),
  elaverix({
    sku: "EL-HC-GABLE",
    title: "One Happy Camper Personalized Gable Favor Boxes, Set of 6",
    materials: "Premium cardstock.",
    dimensions: '"Unknown"',
    priceCents: 3999,
    overlayMaterials: "Premium cardstock (6 flat boxes, size: Unknown) · Damaged/wrong (24h)",
    overlaySkip: "You need pre-folded boxes, exact dimensions, or change-of-mind returns.",
    ledgerBuilt:
      "Premium cardstock (set of 6 empty favor boxes, ships flat; exact dimensions: Unknown, sized for candy, cookies, or small toys)",
    ledgerSkip:
      "You need pre-assembled boxes, exact box dimensions before buying (dimensions: Unknown), or change-of-mind returns. Boxes ship flat and personalized to order.",
    lastVerified:
      "Dec 26, 2026 (live maker feed and written terms; Prop 65: Unknown; 0 safety recalls; decorative favor box, not edible or a toy)",
  }),
  elaverix({
    sku: "EL-HC-BUNDLE",
    title: "One Happy Camper Personalized Party Bundle",
    materials: "Layered cardstock, sequins, acetate, clear stake.",
    dimensions: '"Unknown"',
    priceCents: 7599,
    overlayMaterials: "Cardstock & shaker set (1 + 14 + 6 pcs) · Damaged/wrong only (24h)",
    overlaySkip: "You only need one piece, fast delivery, or change-of-mind returns.",
    ledgerBuilt:
      'Layered cardstock, sequins, sealed acetate, and clear stake (1 shaker cake topper about 8" x 8", 14 cupcake toppers, and 6 gable favor boxes; full bundle dimensions: Unknown)',
    ledgerSkip:
      "You only need a single cake topper, need change-of-mind returns, or need next-day delivery. Personalized bundle made to order in 5 to 7 business days.",
    lastVerified:
      "Dec 26, 2026 (live maker feed and written terms; Prop 65: Unknown; 0 safety recalls; decorative pieces, not toys or edible)",
  }),
  elaverix({
    sku: "EL-LP-CAKE",
    title: "Our Little Pumpkin Personalized Age Cake Topper, Blush & Gold",
    materials: "Cardstock, textured cardstock, glitter cardstock, printed paper, food-safe clear stake.",
    dimensions: 'About 6.5" x 6.5", fully assembled, including stems and leaves',
    priceCents: 2699,
    overlayMaterials: 'Layered & glitter cardstock (age only, 6.5") · Damaged/wrong (24h)',
    overlaySkip: "You want a child's name on it, fast shipping, or change-of-mind returns.",
    ledgerBuilt:
      'Cardstock, textured cardstock, glitter cardstock, printed paper, and a food-safe clear stake (about 6.5" x 6.5", fully assembled, including stems and leaves)',
    ledgerSkip:
      "You want a child's name added (this topper personalizes age only), need change-of-mind returns, or need last-minute delivery without rush processing.",
  }),
  elaverix({
    sku: "EL-LD-GIRL",
    title: "One Lucky Duck Personalized Shaker Cake Topper, Pink & Purple",
    materials: "Cardstock, sequins, rhinestones, acetate, food-safe clear stake.",
    dimensions: 'About 7" x 7.5", fully assembled',
    priceCents: 3499,
    overlayMaterials: 'Cardstock, sequins, rhinestones (7" x 7.5") · Damaged/wrong only (24h)',
    overlaySkip: "You need change-of-mind returns or overnight delivery (5 to 7d make).",
    ledgerBuilt:
      'Layered cardstock, sequins, rhinestones, sealed acetate window, and a food-safe clear stake (about 7" x 7.5", fully assembled)',
    ledgerSkip:
      "You need a returnable item for change of mind or last-minute delivery without rush processing. Personalized to order, decorative only, and non-returnable unless damaged or wrong.",
  }),
  elaverix({
    sku: "EL-LD-BOY",
    title: "One Lucky Duck Personalized Shaker Cake Topper, Blue & Yellow",
    materials: "Cardstock, sequins, acetate, food-safe clear stake.",
    dimensions: 'About 7" x 7.5", fully assembled',
    priceCents: 3499,
    overlayMaterials: 'Cardstock, sequins, acetate shaker (7" x 7.5") · Damaged/wrong (24h)',
    overlaySkip: "You need change-of-mind returns or overnight delivery (5 to 7d make).",
    ledgerBuilt:
      'Layered cardstock, sequins, sealed acetate window, and a food-safe clear stake (about 7" x 7.5", fully assembled)',
    ledgerSkip:
      "You need a returnable item for change of mind or last-minute delivery without rush processing. Personalized to order, decorative only, and non-returnable unless damaged or wrong.",
  }),
  alpcour({
    sku: "APC-FSSABK",
    title: "Alpcour Folding Stadium Seat with Armrests (Black)",
    materials: "Folding alloy frame and Oxford fabric. Country of origin: Unknown.",
    dimensions: '21"W x 17"D x 18"H',
    overlayMaterials: "Alloy frame, Oxford fabric · About 2 business days, then 1 to 5 in transit",
    overlaySkip: "You want a reclining backrest or a seat that stands on the ground.",
    ledgerBuilt:
      "Folding alloy frame and Oxford fabric, with a padded seat, padded backrest and padded armrests; bleacher hooks, cup holder and storage pockets (open size 21 in W x 17 in D x 18 in H; weight limit: Unknown)",
    ledgerSkip:
      "You want a backrest that reclines or need a chair that stands on the ground. This seat has a fixed upright backrest and is meant for a supported bench or bleacher.",
    lastVerified:
      "Dec 29, 2026 (Alpcour product page and product data, plus Alpcour's written terms of Dec 28, 2026; Prop 65: Unknown; CPSC recall check Dec 29, 2026: 0 recalls)",
  }),
  alpcour({
    sku: "APC-RSSBK",
    title: "Alpcour 6-Position Reclining Stadium Seat (Black)",
    materials: "600D polyester with a reinforced anti-slip PVC underside. Country of origin: Unknown.",
    dimensions: '21"W x 14"D x 17"H',
    overlayMaterials: "600D polyester, 6 recline angles · About 2 business days, then 1 to 5 in transit",
    overlaySkip: "You want armrests or a seat that stands on the ground.",
    ledgerBuilt:
      "600D polyester with a reinforced anti-slip PVC underside; padded seat and backrest with 6 reclining positions; no armrests (open size 21 in W x 14 in D x 17 in H; weight limit: Unknown)",
    ledgerSkip:
      "You want armrests or a chair that stands on the ground. This seat has no armrests and is meant for a supported bench or bleacher.",
    lastVerified:
      "Dec 29, 2026 (Alpcour product page, product data and linked quickstart guide, plus Alpcour's written terms of Dec 28, 2026; Prop 65: Unknown; CPSC recall check Dec 29, 2026: 0 recalls)",
  }),
];

const BY_SKU = new Map(ASSAY_RECORDS.map((record) => [record.sku, record]));

export function assayRecordBySku(sku: string) {
  return BY_SKU.get(sku);
}

export function assaySkus() {
  return ASSAY_RECORDS.map((record) => record.sku);
}

export function assayPath(sku: string) {
  return `/assay/${sku}.json`;
}

export const ASSAY_KEY_PATH = "/.well-known/xvaisle-assay-key.json";
export const ASSAY_INDEX_PATH = "/assay";
export const ASSAY_INDEX_LEAD =
  "Each live product has a signed record of what we checked about price, maker and shipping, which anyone can verify with our public key.";
