const WEEKEND = new Set([0, 6]);
const NY = "America/New_York";

const NY_FORMAT = new Intl.DateTimeFormat("en-US", {
  timeZone: NY,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

/** `YYYY-MM-DD` dates from a comma-separated list. Invalid dates are dropped. */
export function parseHolidayList(raw: string | undefined | null) {
  const holidays = new Set<string>();
  if (!raw) return holidays;
  for (const part of raw.split(",")) {
    const stamp = part.trim();
    if (isISODate(stamp)) holidays.add(stamp);
  }
  return holidays;
}

/** Holidays the 7-business-day delay check skips, besides weekends. */
export function storeHolidays() {
  return parseHolidayList(process.env.STORE_HOLIDAYS);
}

function nyDateParts(ms: number) {
  const parts = NY_FORMAT.formatToParts(new Date(ms));
  const read = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? "";
  return {
    year: read("year"),
    month: read("month"),
    day: read("day"),
    hour: Number(read("hour")),
    minute: Number(read("minute")),
    second: Number(read("second")),
  };
}

/** America/New_York calendar date for a UTC instant. */
export function newYorkStamp(ms: number) {
  const parts = nyDateParts(ms);
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function nextISODate(stamp: string) {
  const [year, month, day] = stamp.split("-").map(Number);
  const cursor = new Date(Date.UTC(year, month - 1, day + 1));
  return `${cursor.getUTCFullYear()}-${String(cursor.getUTCMonth() + 1).padStart(2, "0")}-${String(cursor.getUTCDate()).padStart(2, "0")}`;
}

function nyWeekday(stamp: string) {
  const [year, month, day] = stamp.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

/** Offset of America/New_York from UTC at this instant, in milliseconds. */
function nyOffsetMs(ms: number) {
  const parts = nyDateParts(ms);
  const wallAsUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    parts.hour,
    parts.minute,
    parts.second,
  );
  const utcSeconds = Math.trunc(ms / 1000) * 1000;
  return wallAsUtc - utcSeconds;
}

/**
 * Last millisecond of the America/New_York calendar day.
 * The end of a civil day is never inside a DST gap or overlap, so the instant is unique.
 */
export function newYorkEndOfDay(stamp: string) {
  if (!isISODate(stamp)) return Number.NaN;
  const [year, month, day] = stamp.split("-").map(Number);
  const noonUtc = Date.UTC(year, month - 1, day, 16, 0, 0);
  const offset = nyOffsetMs(noonUtc);
  return Date.UTC(year, month - 1, day, 23, 59, 59, 999) - offset;
}

/**
 * End of the America/New_York day that is `days` business days after the New York
 * calendar date of `fromMs`. Weekends and `holidays` (`YYYY-MM-DD`) are skipped.
 */
export function addBusinessDaysSkipping(fromMs: number, days: number, holidays?: ReadonlySet<string>) {
  const skip = holidays ?? new Set<string>();
  let stamp = newYorkStamp(fromMs);
  let left = days;
  if (!Number.isInteger(left) || left < 1) left = 1;
  while (left > 0) {
    stamp = nextISODate(stamp);
    const weekday = nyWeekday(stamp);
    if (WEEKEND.has(weekday)) continue;
    if (skip.has(stamp)) continue;
    left -= 1;
  }
  return newYorkEndOfDay(stamp);
}

/** End of the New York day that is `days` business days after `fromMs`. Weekends are skipped. */
export function addBusinessDays(fromMs: number, days: number) {
  return addBusinessDaysSkipping(fromMs, days);
}

/** Promised ship-by instant. A missing or zero window means 7 business days. */
export function shipDeadline(paidAt: number, shipDaysMax: number | null | undefined) {
  const window = shipDaysMax && shipDaysMax > 0 ? shipDaysMax : 7;
  return addBusinessDaysSkipping(paidAt, window, storeHolidays());
}

export function isISODate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function businessDayStamp(ms: number) {
  const date = new Date(ms);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function formatISODate(iso: string) {
  if (!isISODate(iso)) return iso;
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}
