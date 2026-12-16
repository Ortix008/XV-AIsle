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
