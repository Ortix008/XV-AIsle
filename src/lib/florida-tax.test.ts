import assert from "node:assert/strict";
import test from "node:test";
import { buildStoreCheckoutBody } from "./server/stripe";
import { FLORIDA_ZIP_COUNTIES } from "./florida-zips";
import {
  FLORIDA_STATE_ZIP_MISMATCH,
  FLORIDA_SURTAX_TENTHS,
  FLORIDA_SURTAX_YEAR,
  floridaSalesTaxCents,
  floridaZipCounties,
  isFloridaRateTableStale,
  isFloridaRegion,
  quoteFloridaSalesTax,
  roundFloridaTaxCents,
} from "./florida-tax";

test("the Florida rate-table staleness check uses the date it is given", () => {
  assert.equal(isFloridaRateTableStale(new Date(Date.UTC(2026, 11, 31, 23, 59))), false);
  assert.equal(isFloridaRateTableStale(new Date(Date.UTC(2027, 0, 1, 0, 0))), true);
  assert.equal(FLORIDA_SURTAX_YEAR, 2026);
});

test("Orange and Osceola rates match DR-15DSS 2026", () => {
  assert.equal(Object.keys(FLORIDA_SURTAX_TENTHS).length, 67);
  assert.equal(FLORIDA_SURTAX_TENTHS.ORANGE, 5);
  assert.equal(FLORIDA_SURTAX_TENTHS.OSCEOLA, 15);
  assert.equal(floridaZipCounties("32801").join(","), "ORANGE");
  assert.equal(floridaZipCounties("34741").join(","), "OSCEOLA");
});

test("Florida tax is 6% plus county surtax, capped, and $0 outside Florida", () => {
  const orlando = quoteFloridaSalesTax({ region: "FL", postal: "32801", unitCents: 35400, qty: 1 });
  assert.ok(!("error" in orlando));
  if (!("error" in orlando)) {
    assert.equal(orlando.county, "ORANGE");
    assert.equal(orlando.label, "Florida sales tax (Orange County, 6.5%)");
    assert.equal(orlando.taxCents, 2301);
  }
  const kissimmee = quoteFloridaSalesTax({ region: "Florida", postal: "34741-0001", unitCents: 35400, qty: 1 });
  assert.ok(!("error" in kissimmee));
  if (!("error" in kissimmee)) {
    assert.equal(kissimmee.county, "OSCEOLA");
    assert.equal(kissimmee.label, "Florida sales tax (Osceola County, 7.5%)");
    assert.equal(kissimmee.taxCents, 2655);
  }
  const atlanta = quoteFloridaSalesTax({ region: "GA", postal: "30303", unitCents: 35400, qty: 1 });
  assert.deepEqual(atlanta, { florida: false, taxCents: 0, county: null, label: null });
  const capped = quoteFloridaSalesTax({ region: "FL", postal: "32801", unitCents: 600000, qty: 1 });
  assert.ok(!("error" in capped));
  if (!("error" in capped)) assert.equal(capped.taxCents, 38500);
  const two = quoteFloridaSalesTax({ region: "FL", postal: "32801", unitCents: 600000, qty: 2 });
  assert.ok(!("error" in two));
  if (!("error" in two)) assert.equal(two.taxCents, 77000);
});

test("a ZIP in more than one county requires a county and does not guess", () => {
  assert.deepEqual(floridaZipCounties("32043"), ["CLAY", "PUTNAM"]);
  const missing = quoteFloridaSalesTax({ region: "FL", postal: "32043", unitCents: 10000, qty: 1 });
  assert.deepEqual(missing, { error: "Add the county." });
  const clay = quoteFloridaSalesTax({ region: "FL", postal: "32043", county: "CLAY", unitCents: 10000, qty: 1 });
  assert.ok(!("error" in clay));
  if (!("error" in clay)) assert.equal(clay.county, "CLAY");
  const putnam = quoteFloridaSalesTax({ region: "FL", postal: "32043", county: "PUTNAM", unitCents: 10000, qty: 1 });
  assert.ok(!("error" in putnam));
  if (!("error" in putnam)) assert.equal(putnam.label, "Florida sales tax (Putnam County, 7%)");
});

test("Florida rounding uses the third decimal and half-up", () => {
  assert.equal(roundFloridaTaxCents(12500), 13);
  assert.equal(roundFloridaTaxCents(12400), 12);
  assert.equal(roundFloridaTaxCents(60060), 60);
  assert.equal(floridaSalesTaxCents(1001, 1, 0), 60);
});

test("every ZIP county has a 2026 surtax rate", () => {
  const seen = new Set<string>();
  for (const counties of Object.values(FLORIDA_ZIP_COUNTIES)) {
    for (const county of counties) seen.add(county);
  }
  for (const county of seen) {
    assert.equal(typeof FLORIDA_SURTAX_TENTHS[county], "number", county);
  }
});

test("a Stripe session adds the Florida tax line and does not turn on automatic tax", () => {
  const { body } = buildStoreCheckoutBody({
    kind: "order",
    accountId: "acct",
    name: "Cart",
    amountCents: 35400,
    quantity: 1,
    successPath: "/ok",
    cancelPath: "/no",
    taxLine: { name: "Florida sales tax (Orange County, 6.5%)", amountCents: 2301 },
    prefilledShipping: {
      name: "A Shopper",
      line1: "1 Main",
      line2: "",
      city: "Orlando",
      state: "FL",
      postal: "32801",
      country: "US",
    },
  });
  assert.equal(body.get("line_items[1][price_data][unit_amount]"), "2301");
  assert.equal(body.get("line_items[1][price_data][product_data][name]"), "Florida sales tax (Orange County, 6.5%)");
  assert.equal(body.get("line_items[0][price_data][unit_amount]"), "35400");
  for (const key of body.keys()) {
    assert.equal(key.includes("automatic_tax"), false, key);
    assert.equal(key.startsWith("shipping_address_collection"), false, key);
  }
  const other = buildStoreCheckoutBody({
    kind: "order",
    accountId: "acct",
    name: "Cart",
    amountCents: 35400,
    successPath: "/ok",
    cancelPath: "/no",
    prefilledShipping: {
      name: "A Shopper",
      line1: "1 Peachtree",
      line2: "",
      city: "Atlanta",
      state: "GA",
      postal: "30303",
      country: "US",
    },
  });
  assert.equal(other.body.get("line_items[1][price_data][unit_amount]"), null);
});

test("the ZIP decides Florida tax, and state spellings normalize", () => {
  for (const region of ["FL", "fl", "Fla", "Fla.", "Florida", "florida", "Orlando FL"]) {
    assert.equal(isFloridaRegion(region), true, region);
    const quoted = quoteFloridaSalesTax({ region, postal: "32801", unitCents: 35400, qty: 1 });
    assert.ok(!("error" in quoted), region);
    if (!("error" in quoted)) assert.equal(quoted.taxCents, 2301, region);
  }
  assert.equal(isFloridaRegion("Flagler"), false);
  assert.equal(isFloridaRegion("Oakland"), false);
  const zipNotState = quoteFloridaSalesTax({ region: "GA", postal: "32801", unitCents: 35400, qty: 1 });
  assert.deepEqual(zipNotState, { error: FLORIDA_STATE_ZIP_MISMATCH });
  const stateNotZip = quoteFloridaSalesTax({ region: "FL", postal: "30303", unitCents: 35400, qty: 1 });
  assert.deepEqual(stateNotZip, { error: FLORIDA_STATE_ZIP_MISMATCH });
  const cityToken = quoteFloridaSalesTax({ region: "Orlando FL", postal: "30303", unitCents: 35400, qty: 1 });
  assert.deepEqual(cityToken, { error: FLORIDA_STATE_ZIP_MISMATCH });
});

test("every Florida ZIP is taxed or refused, never $0, for assorted state spellings", () => {
  const spellings = ["FL", "fl", "Fla", "Fla.", "Florida", "florida", "Orlando FL"];
  for (const [zip, counties] of Object.entries(FLORIDA_ZIP_COUNTIES)) {
    for (const region of spellings) {
      const quoted = quoteFloridaSalesTax({ region, postal: zip, unitCents: 10000, qty: 1 });
      if ("error" in quoted) {
        assert.ok(quoted.error === "Add the county." || quoted.error === FLORIDA_STATE_ZIP_MISMATCH, `${zip} ${region}`);
      } else {
        assert.equal(quoted.florida, true, zip);
        assert.ok(quoted.taxCents > 0, `${zip} ${region}`);
      }
      if (counties.length > 1) {
        const picked = quoteFloridaSalesTax({
          region,
          postal: zip,
          county: counties[0],
          unitCents: 10000,
          qty: 1,
        });
        assert.ok(!("error" in picked), `${zip} ${region}`);
        if (!("error" in picked)) assert.ok(picked.taxCents > 0, zip);
      }
    }
    const otherState = quoteFloridaSalesTax({
      region: "GA",
      postal: zip,
      county: counties[0],
      unitCents: 10000,
      qty: 1,
    });
    assert.deepEqual(otherState, { error: FLORIDA_STATE_ZIP_MISMATCH });
  }
});

test("every stored ZIP is in the USPS Florida range, and DOR's out-of-state typos are not taxed", () => {
  for (const zip of Object.keys(FLORIDA_ZIP_COUNTIES)) {
    assert.match(zip, /^(32|33|34)\d{3}$/, zip);
  }
  assert.equal(FLORIDA_ZIP_COUNTIES["21559"], undefined);
  assert.equal(FLORIDA_ZIP_COUNTIES["23442"], undefined);
  assert.equal(FLORIDA_ZIP_COUNTIES["35950"], undefined);
  assert.equal(FLORIDA_ZIP_COUNTIES["37957"], undefined);
  for (const [region, postal] of [
    ["MD", "21559"],
    ["VA", "23442"],
    ["AL", "35950"],
    ["TN", "37957"],
  ] as const) {
    assert.deepEqual(quoteFloridaSalesTax({ region, postal, unitCents: 35400, qty: 1 }), {
      florida: false,
      taxCents: 0,
      county: null,
      label: null,
    });
  }
});

test("a Florida-range ZIP missing from the DOR file still requires a county and is never $0", () => {
  const choices = floridaZipCounties("34958");
  assert.equal(choices.length, Object.keys(FLORIDA_SURTAX_TENTHS).length);
  assert.deepEqual(choices, Object.keys(FLORIDA_SURTAX_TENTHS));
  const picker = quoteFloridaSalesTax({ region: "FL", postal: "34958", unitCents: 10000, qty: 1 });
  assert.deepEqual(picker, { error: "Add the county." });
  const refused = quoteFloridaSalesTax({ region: "GA", postal: "34958", county: "MARTIN", unitCents: 10000, qty: 1 });
  assert.deepEqual(refused, { error: FLORIDA_STATE_ZIP_MISMATCH });
  const picked = quoteFloridaSalesTax({ region: "FL", postal: "34958", county: "DUVAL", unitCents: 10000, qty: 1 });
  assert.ok(!("error" in picked));
  if (!("error" in picked)) {
    assert.equal(picked.county, "DUVAL");
    assert.equal(picked.taxCents, floridaSalesTaxCents(10000, 1, FLORIDA_SURTAX_TENTHS.DUVAL));
    assert.equal(picked.label, "Florida sales tax (Duval County, 7.5%)");
    assert.ok(picked.taxCents > 0);
  }
  for (const postal of ["33906", "32403"]) {
    const missing = quoteFloridaSalesTax({ region: "FL", postal, unitCents: 10000, qty: 1 });
    assert.deepEqual(missing, { error: "Add the county." });
    const other = quoteFloridaSalesTax({ region: "GA", postal, unitCents: 10000, qty: 1 });
    assert.deepEqual(other, { error: FLORIDA_STATE_ZIP_MISMATCH });
  }
});
