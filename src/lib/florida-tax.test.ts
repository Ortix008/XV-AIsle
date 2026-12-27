import assert from "node:assert/strict";
import test from "node:test";
import { buildStoreCheckoutBody } from "./server/stripe";
import { FLORIDA_ZIP_COUNTIES } from "./florida-zips";
import {
  FLORIDA_STATE_ZIP_MISMATCH,
  FLORIDA_SURTAX_TENTHS,
  FLORIDA_SURTAX_YEAR,
  floridaDifferingCounties,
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
  const osceolaQuote = quoteFloridaSalesTax({ region: "Florida", postal: "34741-0001", unitCents: 35400, qty: 1 });
  assert.ok(!("error" in osceolaQuote));
  if (!("error" in osceolaQuote)) {
    assert.equal(osceolaQuote.county, "OSCEOLA");
    assert.equal(osceolaQuote.label, "Florida sales tax (Osceola County, 7.5%)");
    assert.equal(osceolaQuote.taxCents, 2655);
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

test("single, same-rate, and differing Florida ZIPs tax only from the county that belongs", () => {
  const multi = Object.values(FLORIDA_ZIP_COUNTIES).filter((counties) => counties.length > 1);
  assert.equal(multi.length, 161);
  const differing = Object.keys(FLORIDA_ZIP_COUNTIES).filter((zip) => floridaDifferingCounties(zip).length > 1);
  assert.equal(differing.length, 109);
  const single = quoteFloridaSalesTax({ region: "FL", postal: "32801", unitCents: 10000, qty: 1 });
  assert.ok(!("error" in single) && single.florida);
  if (!("error" in single) && single.florida) {
    assert.equal(single.countySource, "zip-single");
    assert.equal(single.county, "ORANGE");
  }
  const same = quoteFloridaSalesTax({ region: "FL", postal: "32073", unitCents: 10000, qty: 1, county: "DUVAL" });
  assert.ok(!("error" in same) && same.florida);
  if (!("error" in same) && same.florida) {
    assert.equal(same.countySource, "zip-same-rate");
    assert.equal(same.county, "CLAY");
    assert.equal(same.taxCents, floridaSalesTaxCents(10000, 1, 15));
  }
  const missing = quoteFloridaSalesTax({ region: "FL", postal: "32258", unitCents: 100, qty: 1 });
  assert.deepEqual(missing, { error: "Add the county." });
  const other = quoteFloridaSalesTax({ region: "FL", postal: "32258", unitCents: 100, qty: 1, county: "ORANGE" });
  assert.deepEqual(other, { error: "That county doesn't match this ZIP." });
  const johns = quoteFloridaSalesTax({ region: "FL", postal: "32258", unitCents: 100, qty: 1, county: "ST JOHNS" });
  const duval = quoteFloridaSalesTax({ region: "FL", postal: "32258", unitCents: 100, qty: 1, county: "Duval" });
  assert.ok(!("error" in johns) && johns.florida);
  assert.ok(!("error" in duval) && duval.florida);
  if (!("error" in johns) && johns.florida && !("error" in duval) && duval.florida) {
    assert.equal(johns.countySource, "shopper-picked");
    assert.equal(duval.countySource, "shopper-picked");
    assert.equal(johns.taxCents, floridaSalesTaxCents(100, 1, 5));
    assert.equal(duval.taxCents, floridaSalesTaxCents(100, 1, 15));
    assert.notEqual(johns.taxCents, duval.taxCents);
  }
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
      const choices = floridaDifferingCounties(zip);
      const quoted = quoteFloridaSalesTax({
        region,
        postal: zip,
        unitCents: 10000,
        qty: 1,
        county: choices[0],
      });
      assert.ok(!("error" in quoted), `${zip} ${region}`);
      if (!("error" in quoted) && quoted.florida) {
        assert.ok(quoted.taxCents > 0, `${zip} ${region}`);
        const source = choices.length > 1 ? "shopper-picked" : counties.length > 1 ? "zip-same-rate" : "zip-single";
        assert.equal(quoted.countySource, source);
      }
    }
    const otherState = quoteFloridaSalesTax({
      region: "GA",
      postal: zip,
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

test("a Florida-range ZIP missing from the DOR file does not match and is never $0", () => {
  const choices = floridaZipCounties("34958");
  assert.equal(choices.length, Object.keys(FLORIDA_SURTAX_TENTHS).length);
  const unknown = quoteFloridaSalesTax({ region: "FL", postal: "34958", unitCents: 10000, qty: 1 });
  assert.deepEqual(unknown, { error: FLORIDA_STATE_ZIP_MISMATCH });
  const refused = quoteFloridaSalesTax({ region: "GA", postal: "34958", unitCents: 10000, qty: 1 });
  assert.deepEqual(refused, { error: FLORIDA_STATE_ZIP_MISMATCH });
  for (const postal of ["33906", "32403"]) {
    const missing = quoteFloridaSalesTax({ region: "FL", postal, unitCents: 10000, qty: 1 });
    assert.deepEqual(missing, { error: FLORIDA_STATE_ZIP_MISMATCH });
    const other = quoteFloridaSalesTax({ region: "GA", postal, unitCents: 10000, qty: 1 });
    assert.deepEqual(other, { error: FLORIDA_STATE_ZIP_MISMATCH });
  }
});
