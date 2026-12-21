import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { TeakHolidayBanner } from "../components/teak-holiday-banner";
import {
  TEAK_HOLIDAY_BANNER_COPY,
  TEAK_HOLIDAY_BANNER_CUTOFF_MS,
  shouldShowTeakHolidayBanner,
  teakHolidayBannerCopy,
  teakHolidayBannerEnabled,
} from "./teak-copy";

const BANNED = ["fr", "ee"].join("");
const EM_DASH = "\u2014";

function ny(year: number, month: number, day: number, hour = 12) {
  return new Date(Date.UTC(year, month - 1, day, hour + 5, 0, 0));
}

describe("teak holiday banner flag", () => {
  it("stays off when the flag is unset, 0, or false", () => {
    assert.equal(teakHolidayBannerEnabled(undefined), false);
    assert.equal(teakHolidayBannerEnabled(""), false);
    assert.equal(teakHolidayBannerEnabled("0"), false);
    assert.equal(teakHolidayBannerEnabled("false"), false);
    assert.equal(shouldShowTeakHolidayBanner(ny(2026, 12, 21), undefined), false);
    assert.equal(shouldShowTeakHolidayBanner(ny(2026, 12, 26), "0"), false);
    assert.equal(teakHolidayBannerCopy(ny(2026, 12, 26), "false"), null);
  });

  it("shows before and during the warehouse window when the flag is on", () => {
    assert.equal(teakHolidayBannerEnabled("1"), true);
    assert.equal(teakHolidayBannerEnabled("true"), true);
    assert.equal(shouldShowTeakHolidayBanner(ny(2026, 12, 21), "1"), true);
    assert.equal(shouldShowTeakHolidayBanner(ny(2026, 12, 26), "true"), true);
    assert.equal(shouldShowTeakHolidayBanner(ny(2027, 1, 4), "1"), true);
    assert.equal(teakHolidayBannerCopy(ny(2026, 12, 26), "1"), TEAK_HOLIDAY_BANNER_COPY);
  });

  it("auto-hides after Jan 4, 2027 even if the flag stays on", () => {
    const afterCutoff = new Date(TEAK_HOLIDAY_BANNER_CUTOFF_MS + 1000);
    assert.equal(shouldShowTeakHolidayBanner(afterCutoff, "1"), false);
    assert.equal(shouldShowTeakHolidayBanner(ny(2027, 1, 5), "1"), false);
    assert.equal(teakHolidayBannerCopy(ny(2027, 1, 5), "true"), null);
  });

  it("keeps banner copy without the launch-scan word and without em dashes", () => {
    assert.equal(new RegExp(`(?:^|[^A-Za-z0-9])${BANNED}(?:$|[^A-Za-z0-9])`, "i").test(TEAK_HOLIDAY_BANNER_COPY), false);
    assert.equal(TEAK_HOLIDAY_BANNER_COPY.includes(EM_DASH), false);
    assert.match(TEAK_HOLIDAY_BANNER_COPY, /Dec 24 to Dec 28/);
    assert.match(TEAK_HOLIDAY_BANNER_COPY, /Dec 31 to Jan 4/);
    assert.match(TEAK_HOLIDAY_BANNER_COPY, /warehouse reopens/);
  });

  it("renders an accessible note only while the helper says the banner is visible", () => {
    const hidden = renderToStaticMarkup(createElement(TeakHolidayBanner, { now: ny(2026, 12, 26), env: "0" }));
    assert.equal(hidden, "");
    const shown = renderToStaticMarkup(createElement(TeakHolidayBanner, { now: ny(2026, 12, 26), env: "1" }));
    assert.match(shown, /role="note"/);
    assert.match(shown, /aria-label="Anderson Teak holiday dispatch"/);
    assert.match(shown, /teak-holiday-banner/);
    assert.equal(shown.includes("warehouse is closed Dec 24 to Dec 28"), true);
    assert.equal(shown.includes("Orders placed during those dates ship when the warehouse reopens."), true);
    const expired = renderToStaticMarkup(createElement(TeakHolidayBanner, { now: ny(2027, 1, 5), env: "1" }));
    assert.equal(expired, "");
  });

  it("keeps the aisle banner outside the two-column product grid", () => {
    const product = readFileSync("src/components/anderson-product.tsx", "utf8");
    const css = readFileSync("src/app/globals.css", "utf8");
    const bannerAt = product.indexOf("<TeakHolidayBanner />");
    const gridAt = product.indexOf('className="ap-product-page"');
    assert.equal(bannerAt >= 0 && gridAt > bannerAt, true);
    assert.equal(product.includes('className="teak-aisle-product"'), true);
    assert.match(css, /\.teak-holiday-banner \{[\s\S]*grid-column: 1 \/ -1;/);
    assert.match(css, /@media \(max-width: 639px\) \{[\s\S]*\.teak-aisle-product,[\s\S]*padding-inline: 16px;/);
    assert.match(css, /@media \(max-width: 639px\) \{[\s\S]*\.teak-shop-product \{[\s\S]*padding-inline: 16px;/);
  });
});
