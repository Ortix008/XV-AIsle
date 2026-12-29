import assert from "node:assert/strict";
import test from "node:test";
import {
  addBusinessDaysSkipping,
  newYorkEndOfDay,
  newYorkStamp,
  shipDeadline,
} from "./business-days";

test("store deadlines use the New York calendar date of payment", () => {
  const lateUtc = Date.UTC(2026, 11, 29, 2, 0, 0);
  assert.equal(newYorkStamp(lateUtc), "2026-12-28");
  const deadline = shipDeadline(lateUtc, 1);
  assert.equal(newYorkStamp(deadline), "2026-12-29");
  assert.equal(deadline, newYorkEndOfDay("2026-12-29"));
});

test("deadlines land at the end of the New York day across DST", () => {
  const beforeSpring = Date.UTC(2026, 2, 6, 17, 0, 0);
  const springDeadline = addBusinessDaysSkipping(beforeSpring, 1, new Set());
  assert.equal(newYorkStamp(springDeadline), "2026-03-09");
  assert.equal(new Date(springDeadline).toISOString(), "2026-03-10T03:59:59.999Z");

  const beforeFall = Date.UTC(2026, 9, 30, 16, 0, 0);
  const fallDeadline = addBusinessDaysSkipping(beforeFall, 1, new Set());
  assert.equal(newYorkStamp(fallDeadline), "2026-11-02");
  assert.equal(new Date(fallDeadline).toISOString(), "2026-11-03T04:59:59.999Z");
});

test("weekdays come from the calendar date and end of day uses the New York offset", () => {
  assert.equal(newYorkEndOfDay("2026-01-15"), Date.UTC(2026, 0, 16, 4, 59, 59, 999));
  assert.equal(newYorkEndOfDay("2026-07-15"), Date.UTC(2026, 6, 16, 3, 59, 59, 999));
  const friday = Date.UTC(2026, 9, 2, 15, 0, 0);
  const deadline = addBusinessDaysSkipping(friday, 1, new Set());
  assert.equal(newYorkStamp(deadline), "2026-10-05");
});

test("STORE_HOLIDAYS skip a weekday inside the window", () => {
  const monday = Date.UTC(2026, 9, 5, 15, 0, 0);
  const holiday = new Set(["2026-10-12"]);
  const deadline = addBusinessDaysSkipping(monday, 7, holiday);
  assert.equal(newYorkStamp(deadline), "2026-10-15");
  assert.equal(deadline, newYorkEndOfDay("2026-10-15"));
});
