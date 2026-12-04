import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

process.env.DATABASE_PATH = join(mkdtempSync(join(tmpdir(), "xvaisle-anderson-")), "store.sqlite");
delete process.env.DEMO_SEED;
delete process.env.STORE_OPERATOR_EMAIL;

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
