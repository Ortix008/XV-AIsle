import { FLORIDA_ZIP_COUNTIES } from "./florida-zips";
import { FLORIDA_ZIP_PREDOMINANT } from "./florida-zip-predominant";

/**
 * Discretionary sales surtax for calendar year 2026.
 * Source: Florida Department of Revenue Form DR-15DSS (R. 11/25),
 * "Discretionary Sales Surtax Information for Calendar Year 2026".
 * https://floridarevenue.com/forms_library/current/dr15dss_26.pdf
 * Rates below are the form's total county surtax, effective January 1, 2026.
 * State sales tax is 6% and is not in this table.
 * Values are tenths of a percent (15 = 1.5%).
 */
export const FLORIDA_SURTAX_YEAR = 2026;

/** True when the checked-in DR-15DSS year is older than `now`'s UTC year. */
export function isFloridaRateTableStale(now: Date, year = FLORIDA_SURTAX_YEAR) {
  return year < now.getUTCFullYear();
}

export const FLORIDA_SURTAX_EFFECTIVE = "2026-01-01";

export const FLORIDA_STATE_TENTHS = 60;

/** First $5,000 of each item's sales price is subject to surtax. */
export const FLORIDA_SURTAX_CAP_CENTS = 500_000;

export const FLORIDA_SURTAX_TENTHS: Record<string, number> = {
  ALACHUA: 15,
  BAKER: 10,
  BAY: 10,
  BRADFORD: 10,
  BREVARD: 10,
  BROWARD: 10,
  CALHOUN: 15,
  CHARLOTTE: 10,
  CITRUS: 0,
  CLAY: 15,
  COLLIER: 0,
  COLUMBIA: 15,
  DESOTO: 15,
  DIXIE: 10,
  DUVAL: 15,
  ESCAMBIA: 15,
  FLAGLER: 10,
  FRANKLIN: 15,
  GADSDEN: 15,
  GILCHRIST: 10,
  GLADES: 10,
  GULF: 10,
  HAMILTON: 20,
  HARDEE: 10,
  HENDRY: 15,
  HERNANDO: 5,
  HIGHLANDS: 15,
  HILLSBOROUGH: 15,
  HOLMES: 15,
  "INDIAN RIVER": 10,
  JACKSON: 15,
  JEFFERSON: 10,
  LAFAYETTE: 10,
  LAKE: 10,
  LEE: 5,
  LEON: 15,
  LEVY: 10,
  LIBERTY: 15,
  MADISON: 15,
  MANATEE: 10,
  MARION: 15,
  MARTIN: 5,
  "MIAMI-DADE": 10,
  MONROE: 15,
  NASSAU: 10,
  OKALOOSA: 10,
  OKEECHOBEE: 10,
  ORANGE: 5,
  OSCEOLA: 15,
  "PALM BEACH": 5,
  PASCO: 10,
  PINELLAS: 10,
  POLK: 10,
  PUTNAM: 10,
  "SANTA ROSA": 10,
  SARASOTA: 10,
  SEMINOLE: 10,
  "ST JOHNS": 5,
  "ST LUCIE": 10,
  SUMTER: 10,
  SUWANNEE: 10,
  TAYLOR: 10,
  UNION: 10,
  VOLUSIA: 5,
  WAKULLA: 15,
  WALTON: 10,
  WASHINGTON: 15,
};

const COUNTY_LABEL: Record<string, string> = {
  DESOTO: "DeSoto",
  "MIAMI-DADE": "Miami-Dade",
  "ST JOHNS": "St. Johns",
  "ST LUCIE": "St. Lucie",
};

export function floridaCountyLabel(county: string) {
  const special = COUNTY_LABEL[county];
  if (special) return special;
  return county
    .split(" ")
    .map((word) => word.charAt(0) + word.slice(1).toLowerCase())
    .join(" ");
}

export function floridaRateLabel(county: string) {
  const tenths = FLORIDA_STATE_TENTHS + (FLORIDA_SURTAX_TENTHS[county] ?? 0);
  const whole = Math.floor(tenths / 10);
  const frac = tenths % 10;
  return frac === 0 ? `${whole}%` : `${whole}.${frac}%`;
}

export function floridaTaxLabel(county: string) {
  return `Florida sales tax (${floridaCountyLabel(county)} County, ${floridaRateLabel(county)})`;
}

export function floridaZip5(value: string) {
  const digits = value.trim().replace(/[\s-]/g, "");
  if (!/^\d{5}(?:\d{4})?$/.test(digits)) return null;
  return digits.slice(0, 5);
}

export const FLORIDA_STATE_ZIP_MISMATCH = "Your ZIP code and state don't match.";

const FLORIDA_STATE_TOKENS = new Set(["fl", "fla", "florida"]);

/** Whole-token match. FL, Fla., Florida, and "Orlando FL" are Florida. Flagler is not. */
export function isFloridaRegion(value: string) {
  const cleaned = value
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return false;
  return cleaned.split(" ").some((token) => FLORIDA_STATE_TOKENS.has(token));
}

/** USPS Florida ZIP prefixes are 320 through 349. */
export function isFloridaZipRange(zip: string) {
  const prefix = Number(zip.slice(0, 3));
  return prefix >= 320 && prefix <= 349;
}

export function floridaZipCounties(postal: string) {
  const zip = floridaZip5(postal);
  if (!zip) return [];
  const listed = FLORIDA_ZIP_COUNTIES[zip];
  if (listed && listed.length > 0) return listed;
  if (isFloridaZipRange(zip)) return Object.keys(FLORIDA_SURTAX_TENTHS);
  return [];
}

/**
 * Florida half-up to the next cent: the third decimal of the dollar is the
 * deciding digit. 5 or more rounds the cent up. Computed in integer
 * hundred-thousandths of a dollar so the third decimal is exact.
 */
export function roundFloridaTaxCents(microDollars: number) {
  if (!Number.isFinite(microDollars) || microDollars <= 0) return 0;
  const micro = Math.round(microDollars);
  const cents = Math.floor(micro / 1000);
  const third = Math.floor(micro / 100) % 10;
  return third >= 5 ? cents + 1 : cents;
}

/** Tax in hundred-thousandths of a dollar for one order, before rounding. */
export function floridaTaxMicro(unitCents: number, qty: number, surtaxTenths: number) {
  const units = Math.max(0, qty);
  const price = Math.max(0, unitCents);
  const state = price * FLORIDA_STATE_TENTHS * units;
  const surtaxBase = Math.min(price, FLORIDA_SURTAX_CAP_CENTS);
  const surtax = surtaxBase * surtaxTenths * units;
  return state + surtax;
}

export function floridaSalesTaxCents(unitCents: number, qty: number, surtaxTenths: number) {
  return roundFloridaTaxCents(floridaTaxMicro(unitCents, qty, surtaxTenths));
}

export type CountySource = "zip-single" | "zip-predominant";

export type FloridaTaxQuote =
  | { florida: false; taxCents: 0; county: null; label: null }
  | { florida: true; taxCents: number; county: string; countySource: CountySource; label: string }
  | { error: string };

/** A shopper county is ignored. Kept so a missing predominant row still fails closed. */
function countyFromZip(zip: string, listed: readonly string[]): { county: string; countySource: CountySource } | { error: string } {
  if (listed.length === 1) return { county: listed[0] ?? "", countySource: "zip-single" };
  const predominant = FLORIDA_ZIP_PREDOMINANT[zip];
  if (predominant && listed.includes(predominant)) return { county: predominant, countySource: "zip-predominant" };
  return { error: "Add the county." };
}

export function quoteFloridaSalesTax(input: {
  region: string;
  postal: string;
  county?: string | null;
  unitCents: number;
  qty: number;
}): FloridaTaxQuote {
  void input.county;
  const zip = floridaZip5(input.postal);
  const listed = zip ? FLORIDA_ZIP_COUNTIES[zip] : undefined;
  const zipIsFlorida = Boolean(zip && isFloridaZipRange(zip));
  const stateIsFlorida = isFloridaRegion(input.region);
  if (zipIsFlorida !== stateIsFlorida) return { error: FLORIDA_STATE_ZIP_MISMATCH };
  if (!zipIsFlorida || !zip) return { florida: false, taxCents: 0, county: null, label: null };
  if (!listed || listed.length === 0) return { error: FLORIDA_STATE_ZIP_MISMATCH };
  const resolved = countyFromZip(zip, listed);
  if ("error" in resolved) return resolved;
  const surtax = FLORIDA_SURTAX_TENTHS[resolved.county];
  if (surtax === undefined) return { error: FLORIDA_STATE_ZIP_MISMATCH };
  const taxCents = floridaSalesTaxCents(input.unitCents, input.qty, surtax);
  return {
    florida: true,
    taxCents,
    county: resolved.county,
    countySource: resolved.countySource,
    label: floridaTaxLabel(resolved.county),
  };
}
