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
});

test("Orlando FL keeps the city and saves FL", () => {
  assert.deepEqual(normalizeUsShipPlace("Orlando FL", "FL"), { city: "Orlando", region: "FL" });
  assert.deepEqual(normalizeUsShipPlace("Orlando FL", "Florida"), { city: "Orlando", region: "FL" });
  assert.deepEqual(normalizeUsShipPlace("Orlando FL", ""), { city: "Orlando", region: "FL" });
  assert.deepEqual(normalizeUsShipPlace("Orlando", "Orlando FL"), { city: "Orlando", region: "FL" });
  assert.deepEqual(normalizeUsShipPlace("Orlando", "fl"), { city: "Orlando", region: "FL" });
  assert.deepEqual(normalizeUsShipPlace("Orlando Florida", "FL"), { city: "Orlando", region: "FL" });
});

test("a real city is not rewritten from the state field", () => {
  assert.deepEqual(normalizeUsShipPlace("Tampa", "Orlando FL"), { city: "Tampa", region: "FL" });
  assert.deepEqual(normalizeUsShipPlace("Port Washington", "NY"), { city: "Port Washington", region: "NY" });
  assert.deepEqual(normalizeUsShipPlace("Port Washington", "WA"), { city: "Port Washington", region: "WA" });
});
