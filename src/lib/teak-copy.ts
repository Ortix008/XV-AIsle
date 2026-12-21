/** Genie-approved shopper copy. Character for character. */

export const TEAK_SHIP_REFUSAL_MSG =
  "Sorry, this item can't ship to that address. We can deliver it to street addresses in the contiguous U.S. only, not to Alaska, Hawaii, U.S. territories, PO boxes or APO/FPO addresses.";

export const HOLIDAY_SHIP_NOTE =
  "Holiday note: orders placed Dec 24–28 or Dec 31–Jan 4 ship once our supplier reopens, so allow a few extra days.";

export const TEAK_DELIVERY_LINE = "Ships in 5–10 business days.";

/** Inclusive month-day windows. A window that wraps New Year sets end before start. */
export const HOLIDAY_SHIP_RANGES = [
  { startMonth: 12, startDay: 24, endMonth: 12, endDay: 28 },
  { startMonth: 12, startDay: 31, endMonth: 1, endDay: 4 },
] as const;

function newYorkMonthDay(now: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const month = Number(parts.find((part) => part.type === "month")?.value);
  const day = Number(parts.find((part) => part.type === "day")?.value);
  return month * 100 + day;
}

/** Holiday note for a New York calendar date, or null outside the configured windows. */
export function holidayShipNote(now = new Date()) {
  const stamp = newYorkMonthDay(now);
  for (const range of HOLIDAY_SHIP_RANGES) {
    const start = range.startMonth * 100 + range.startDay;
    const end = range.endMonth * 100 + range.endDay;
    const inside = start <= end ? stamp >= start && stamp <= end : stamp >= start || stamp <= end;
    if (inside) return HOLIDAY_SHIP_NOTE;
  }
  return null;
}

/** Verified Dec 18 warehouse dates. No em dash and no launch-scan wording. */
export const TEAK_HOLIDAY_BANNER_COPY =
  "Anderson Teak's warehouse is closed Dec 24 to Dec 28 and Dec 31 to Jan 4. Orders placed during those dates ship when the warehouse reopens.";

/** Inclusive end of Jan 4, 2027 in America/New_York (UTC-5). */
export const TEAK_HOLIDAY_BANNER_CUTOFF_MS = Date.parse("2027-01-05T04:59:59Z");

const BANNER_ON = new Set(["1", "true"]);

/** Explicit env flag. Unset, empty, "0", and "false" stay off. */
export function teakHolidayBannerEnabled(value = process.env.TEAK_HOLIDAY_BANNER) {
  return BANNER_ON.has(value?.trim().toLowerCase() ?? "");
}

function newYorkDateStamp(now: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const year = Number(parts.find((part) => part.type === "year")?.value);
  const month = Number(parts.find((part) => part.type === "month")?.value);
  const day = Number(parts.find((part) => part.type === "day")?.value);
  return year * 10000 + month * 100 + day;
}

/** Banner stays hidden unless the flag is on, and auto-hides after Jan 4, 2027 ET. */
export function shouldShowTeakHolidayBanner(now = new Date(), env = process.env.TEAK_HOLIDAY_BANNER) {
  if (!teakHolidayBannerEnabled(env)) return false;
  if (now.getTime() > TEAK_HOLIDAY_BANNER_CUTOFF_MS) return false;
  return newYorkDateStamp(now) <= 20270104;
}

export function teakHolidayBannerCopy(now = new Date(), env = process.env.TEAK_HOLIDAY_BANNER) {
  return shouldShowTeakHolidayBanner(now, env) ? TEAK_HOLIDAY_BANNER_COPY : null;
}
