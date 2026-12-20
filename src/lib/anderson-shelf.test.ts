import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

process.env.DATABASE_PATH = join(mkdtempSync(join(tmpdir(), "xvaisle-anderson-")), "store.sqlite");
delete process.env.DEMO_SEED;
delete process.env.STORE_OPERATOR_EMAIL;
delete process.env.CHECKOUT_OPEN;

test("visible Anderson SKUs are published at MAP and hidden SKUs are not", async () => {
  const { getListing } = await import("./server/store");
  const { evaluateStock } = await import("./server/inventory");
  const visible = getListing("KC-033");
  assert.ok(visible);
  assert.equal(visible.published, true);
  assert.equal(visible.priceCents, 35400);
  assert.equal(visible.hiddenFromShop, false);
  assert.equal(visible.stockCap, 999);
  const stock = evaluateStock({ productId: "KC-033", variantId: null, qty: 2 });
  assert.equal(stock.ok, true);
  if (stock.ok) assert.equal(stock.qty, 2);
  const hidden = getListing("KC-053");
  assert.ok(hidden);
  assert.equal(hidden.published, false);
  const refused = evaluateStock({ productId: "KC-053", variantId: null, qty: 1 });
  assert.equal(refused.ok, false);
});

test("the catalog omits Anderson prices when SHOW_PRICES is unset", async () => {
  const previous = process.env.SHOW_PRICES;
  delete process.env.SHOW_PRICES;
  try {
    const { GET } = await import("../app/api/store/catalog/route");
    const { getListing } = await import("./server/store");
    const response = await GET();
    const body = (await response.json()) as { products: Array<{ id: string; price?: string }> };
    const item = body.products.find((product) => product.id === "KC-033");
    assert.ok(item);
    assert.equal(item.price, "354.00");
    const held = body.products.find((product) => product.id === "SPA-3120");
    assert.equal(held, undefined);
    const hidden = getListing("SPA-3120");
    assert.ok(hidden);
    assert.equal(hidden.published, false);
    assert.equal(hidden.hiddenFromShop, true);
  } finally {
    if (previous === undefined) delete process.env.SHOW_PRICES;
    else process.env.SHOW_PRICES = previous;
  }
});

test("priced teak can be added with prices hidden, and other SKUs stay closed", async () => {
  const previousCheckout = process.env.CHECKOUT_OPEN;
  const previousStripe = process.env.STRIPE_SECRET_KEY;
  process.env.CHECKOUT_OPEN = "1";
  process.env.STRIPE_SECRET_KEY = "sk_test_cart_gate";
  try {
    const { POST } = await import("../app/api/store/cart/route");
    const cases = [
      ["KC-033", 200],
      ["not-a-page", 503],
      ["SPA-5050", 503],
      ["SPA-6161", 503],
      ["SPA-3120", 503],
      ["WDH-047", 503],
    ] as const;
    for (const [productId, status] of cases) {
      const response = await POST(
        new Request("http://localhost/api/store/cart", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ productId, qty: 1 }),
        }),
      );
      assert.equal(response.status, status, productId);
    }
  } finally {
    if (previousCheckout === undefined) delete process.env.CHECKOUT_OPEN;
    else process.env.CHECKOUT_OPEN = previousCheckout;
    if (previousStripe === undefined) delete process.env.STRIPE_SECRET_KEY;
    else process.env.STRIPE_SECRET_KEY = previousStripe;
  }
});

test("the cart route answers with the closed checkout line before inventory", async () => {
  const { POST } = await import("../app/api/store/cart/route");
  const response = await POST(
    new Request("http://localhost/api/store/cart", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ productId: "not-a-page", qty: 1 }),
    }),
  );
  assert.equal(response.status, 503);
  const body = (await response.json()) as { error: string };
  assert.equal(body.error, "Card checkout isn't open yet.");
});
