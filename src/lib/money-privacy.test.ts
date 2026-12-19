import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { privateMoneyLeak } from "../../scripts/money-privacy";

describe("private money scan", () => {
  it("ignores a timestamp that contains 7351", () => {
    const payload = JSON.stringify({
      createdAt: 1797351117569,
      at: "2026-12-15T16:13:41.968Z",
    });
    assert.equal(payload.includes("7351"), true);
    assert.equal(privateMoneyLeak(payload), null);
  });

  it("still fails on a real cost string", () => {
    assert.equal(privateMoneyLeak('{"supplierAmountCents":7351}'), "7351");
    assert.equal(privateMoneyLeak("73.51"), "73.51");
    assert.equal(privateMoneyLeak("$73.51"), "73.51");
  });
});
