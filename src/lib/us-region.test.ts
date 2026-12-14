import assert from "node:assert/strict";
import test from "node:test";
import { normalizeUsShipPlace, usStateCode } from "./us-region";

test("US state spellings become the 2-letter code", () => {
  assert.equal(usStateCode("FL"), "FL");
  assert.equal(usStateCode("fl"), "FL");
  assert.equal(usStateCode("Florida"), "FL");
  assert.equal(usStateCode("florida"), "FL");
  assert.equal(usStateCode("Fla."), "FL");
  assert.equal(usStateCode("New York"), "NY");
  assert.equal(usStateCode("Georgia"), "GA");
  assert.equal(usStateCode("Washington DC"), "DC");
  assert.equal(usStateCode("West Virginia"), "WV");
  assert.equal(usStateCode("Washington"), "WA");
  assert.equal(usStateCode("Port Washington"), null);
});

test("Orlando FL keeps the city and saves FL", () => {
  assert.deepEqual(normalizeUsShipPlace("Orlando FL", "FL"), { city: "Orlando", region: "FL" });
  assert.deepEqual(normalizeUsShipPlace("Orlando FL", "Florida"), { city: "Orlando", region: "FL" });
  assert.deepEqual(normalizeUsShipPlace("Orlando FL", ""), { city: "Orlando", region: "FL" });
  assert.deepEqual(normalizeUsShipPlace("Orlando", "Orlando FL"), { city: "Orlando", region: "FL" });
  assert.deepEqual(normalizeUsShipPlace("Orlando", "fl"), { city: "Orlando", region: "FL" });
  assert.deepEqual(normalizeUsShipPlace("Orlando Florida", "FL"), { city: "Orlando Florida", region: "FL" });
  assert.deepEqual(normalizeUsShipPlace("Orlando, FL", ""), { city: "Orlando", region: "FL" });
  assert.deepEqual(normalizeUsShipPlace("Orlando, FL", "FL"), { city: "Orlando", region: "FL" });
  assert.deepEqual(normalizeUsShipPlace("Port Washington NY", ""), { city: "Port Washington", region: "NY" });
});

test("a real city is not rewritten from the state field", () => {
  assert.deepEqual(normalizeUsShipPlace("Tampa", "Orlando FL"), { city: "Tampa", region: "FL" });
  assert.deepEqual(normalizeUsShipPlace("Port Washington", "NY"), { city: "Port Washington", region: "NY" });
  assert.deepEqual(normalizeUsShipPlace("Port Washington", "WA"), { city: "Port Washington", region: "WA" });
  assert.deepEqual(normalizeUsShipPlace("Port Washington", "NY", "11050"), { city: "Port Washington", region: "NY" });
});

test("a trailing state name is not a code, and a disagreeing ZIP is left as typed", () => {
  assert.deepEqual(normalizeUsShipPlace("Port Washington", "Port Washington", "11050"), {
    city: "Port Washington",
    region: "Port Washington",
  });
  assert.notEqual(normalizeUsShipPlace("Port Washington", "Port Washington", "11050").region, "WA");
  assert.deepEqual(normalizeUsShipPlace("Washington DC", "Washington", "20001"), {
    city: "Washington DC",
    region: "Washington",
  });
  assert.notEqual(normalizeUsShipPlace("Washington DC", "Washington", "20001").region, "WA");
});

test("dotted initials map only when the ZIP agrees", () => {
  assert.deepEqual(normalizeUsShipPlace("Charleston", "W.V.", "25301"), { city: "Charleston", region: "WV" });
  assert.deepEqual(normalizeUsShipPlace("Charleston", "W.V.", "32801"), { city: "Charleston", region: "W.V." });
  assert.deepEqual(normalizeUsShipPlace("New York", "N.Y.", "10001"), { city: "New York", region: "NY" });
  assert.deepEqual(normalizeUsShipPlace("Orlando", "F.L.", "32801"), { city: "Orlando", region: "FL" });
  assert.deepEqual(normalizeUsShipPlace("Orlando", "F.L.", "11050"), { city: "Orlando", region: "F.L." });
});
