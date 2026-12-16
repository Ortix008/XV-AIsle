import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { checkoutOpen, shopperCheckoutRefused } from "./shop-buying";

process.env.DATABASE_PATH = join(mkdtempSync(join(tmpdir(), "xvaisle-checkout-open-")), "store.sqlite");

function restoreEnv(previousCheckout: string | undefined, previousPrices: string | undefined) {
  if (previousCheckout === undefined) delete process.env.CHECKOUT_OPEN;
  else process.env.CHECKOUT_OPEN = previousCheckout;
  if (previousPrices === undefined) delete process.env.SHOW_PRICES;
  else process.env.SHOW_PRICES = previousPrices;
}

test("checkoutOpen is true only for exactly 1", () => {
  const previousCheckout = process.env.CHECKOUT_OPEN;
  const previousPrices = process.env.SHOW_PRICES;
  try {
    delete process.env.CHECKOUT_OPEN;
    assert.equal(checkoutOpen(), false);
    assert.equal(checkoutOpen(""), false);
    assert.equal(checkoutOpen("0"), false);
    assert.equal(checkoutOpen("true"), false);
    assert.equal(checkoutOpen("1"), true);
    assert.equal(checkoutOpen(" 1"), false);
    assert.equal(checkoutOpen("1 "), false);
  } finally {
    restoreEnv(previousCheckout, previousPrices);
  }
});

test("checkout stays refused when CHECKOUT_OPEN is unset, even if prices are visible", () => {
  const previousCheckout = process.env.CHECKOUT_OPEN;
  const previousPrices = process.env.SHOW_PRICES;
  try {
    delete process.env.CHECKOUT_OPEN;
    process.env.SHOW_PRICES = "1";
    assert.equal(checkoutOpen(), false);
    assert.equal(shopperCheckoutRefused(), true);
  } finally {
    restoreEnv(previousCheckout, previousPrices);
  }
});

test("hidden prices refuse checkout even when CHECKOUT_OPEN is 1", () => {
  const previousCheckout = process.env.CHECKOUT_OPEN;
  const previousPrices = process.env.SHOW_PRICES;
  try {
    process.env.CHECKOUT_OPEN = "1";
    for (const prices of [undefined, "", "0"] as const) {
      if (prices === undefined) delete process.env.SHOW_PRICES;
      else process.env.SHOW_PRICES = prices;
      assert.equal(checkoutOpen(), true);
      assert.equal(shopperCheckoutRefused(), true, `SHOW_PRICES ${prices === undefined ? "unset" : JSON.stringify(prices)}`);
    }
  } finally {
    restoreEnv(previousCheckout, previousPrices);
  }
});

test("checkout opens only when CHECKOUT_OPEN is 1 and prices are visible", () => {
  const previousCheckout = process.env.CHECKOUT_OPEN;
  const previousPrices = process.env.SHOW_PRICES;
  try {
    process.env.CHECKOUT_OPEN = "1";
    process.env.SHOW_PRICES = "1";
    assert.equal(shopperCheckoutRefused(), false);
  } finally {
    restoreEnv(previousCheckout, previousPrices);
  }
});

test("the checkout route refuses when CHECKOUT_OPEN is unset", async () => {
  const previousCheckout = process.env.CHECKOUT_OPEN;
  const previousPrices = process.env.SHOW_PRICES;
  delete process.env.CHECKOUT_OPEN;
  process.env.SHOW_PRICES = "1";
  try {
    const { POST } = await import("../app/api/store/checkout/route");
    const response = await POST(
      new Request("http://127.0.0.1/api/store/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ productId: "KC-033", qty: 1 }),
      }),
    );
    assert.equal(response.status, 503);
    const body = (await response.json()) as { error?: string; url?: string };
    assert.equal(body.error, "Card checkout isn't open yet.");
    assert.equal(body.url, undefined);
  } finally {
    restoreEnv(previousCheckout, previousPrices);
  }
});

test("the checkout route refuses when prices are hidden even if CHECKOUT_OPEN is 1", async () => {
  const previousCheckout = process.env.CHECKOUT_OPEN;
  const previousPrices = process.env.SHOW_PRICES;
  process.env.CHECKOUT_OPEN = "1";
  delete process.env.SHOW_PRICES;
  try {
    const { POST } = await import("../app/api/store/checkout/route");
    const response = await POST(
      new Request("http://127.0.0.1/api/store/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ productId: "SPA-3120", qty: 1 }),
      }),
    );
    assert.equal(response.status, 503);
    const body = (await response.json()) as { error?: string; url?: string };
    assert.equal(body.error, "Card checkout isn't open yet.");
    assert.equal(body.url, undefined);
  } finally {
    restoreEnv(previousCheckout, previousPrices);
  }
});
