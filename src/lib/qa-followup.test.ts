import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { ANDERSON_RETURN_BOX, ANDERSON_RETURNS_NOTE, ANDERSON_SKUS } from "./anderson-teak";
import { quoteReturnRefund } from "./anderson-refund";
import { storeStatusLine } from "../components/orders-view";
import { RETURNS_EMAILED } from "./return-address";
import { TEAK_NOT_ORDERABLE } from "./teak-order-lock";

process.env.DATABASE_PATH = join(mkdtempSync(join(tmpdir(), "xvaisle-followup-")), "store.sqlite");
delete process.env.DEMO_SEED;

const delivered = Date.UTC(2026, 11, 1);
const DAY = 24 * 60 * 60 * 1000;

test("the approved return note no longer points at the order page", () => {
  assert.equal(
    ANDERSON_RETURNS_NOTE,
    "Returns go back to Anderson Teak's US warehouse. We'll email you the return address when you start a return.",
  );
});

test("an unchecked condition is ineligible and recorded tax is quoted in full", () => {
  const refused = quoteReturnRefund(
    [
      {
        productId: "KC-033",
        itemCents: 10000,
        taxCents: 250,
        anderson: true,
        unassembled: false,
        originalBox: true,
        deliveredAt: delivered,
      },
    ],
    delivered + DAY,
    0,
  );
  assert.deepEqual(refused, { error: ANDERSON_RETURN_BOX });
  assert.match(ANDERSON_RETURN_BOX, /unassembled and in its original box/);

  const quoted = quoteReturnRefund(
    [
      {
        productId: "KC-033",
        itemCents: 10000,
        taxCents: 250,
        anderson: true,
        unassembled: true,
        originalBox: true,
        deliveredAt: delivered,
      },
    ],
    delivered + DAY,
    0,
  );
  assert.ok("refundCents" in quoted);
  assert.equal(quoted.taxCents, 250);
  assert.equal(quoted.refundCents, 10250);
});

test("Delivered is shown once, with the date when there is one", () => {
  const line = storeStatusLine("delivered", Date.UTC(2026, 11, 4));
  assert.equal(line.startsWith("Delivered"), true);
  assert.equal(line.split("Delivered").length, 2);
  assert.equal(storeStatusLine("delivered", null), "Delivered");
  assert.equal(storeStatusLine("paid", null).includes("Delivered"), false);
});

test("tax cents and the Anderson return fallback come from the order", async () => {
  const { adminRefundQuote } = await import("./server/order-view");
  const { orderSummary } = await import("./server/order-summary");
  const { getListing } = await import("./server/store");
  assert.ok(getListing("KC-033"));
  const quote = adminRefundQuote(
    {
      productId: "KC-033",
      amountCents: 10000,
      taxCents: 80,
      deliveredAt: delivered,
    } as never,
    delivered + DAY,
  );
  assert.ok(quote);
  assert.equal(quote.taxCents, 80);
  const missing = adminRefundQuote(
    {
      productId: "KC-033",
      amountCents: 10000,
      taxCents: null,
      deliveredAt: delivered,
    } as never,
    delivered + DAY,
  );
  assert.equal(missing?.taxCents, null);
  const summary = orderSummary({
    productId: "KC-033",
    number: "XV-1",
    title: "Cart",
    qty: 1,
    amountCents: 10000,
    returnLine1: null,
  } as never);
  assert.equal(summary.returnAddress, RETURNS_EMAILED);
});

test("Anderson cart and checkout stay locked until a shipping amount is set", async () => {
  const { checkoutGate } = await import("./checkout-gate");
  const original = checkoutGate.refused;
  checkoutGate.refused = () => false;
  const sku = ANDERSON_SKUS.find((item) => item.sku === "KC-033");
  assert.ok(sku);
  const previous = sku.shippingCents;
  try {
    const { getDb } = await import("./server/db");
    getDb()
      .prepare(
        `INSERT INTO listings (
           product_id, account_id, sku, title, description, price_cents, image,
           supplier_name, supplier_origin, ship_days_min, ship_days_max, published,
           hidden_from_shop, stock_cap, stock_on_hand
         ) VALUES ('pan-1', 'acct', 'PAN', 'Pan', 'A pan', 2000, '/pan.webp', 'Us', 'United States', 1, 3, 1, 0, 5, 5)`,
      )
      .run();
    const { POST: cart } = await import("../app/api/store/cart/route");
    const { POST: checkout } = await import("../app/api/store/checkout/route");
    const locked = await cart(
      new Request("http://localhost/api/store/cart", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ productId: "KC-033", qty: 1 }),
      }),
    );
    assert.equal(locked.status, 409);
    assert.equal(((await locked.json()) as { error: string }).error, TEAK_NOT_ORDERABLE);
    const other = await cart(
      new Request("http://localhost/api/store/cart", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ productId: "pan-1", qty: 1 }),
      }),
    );
    assert.equal(other.status, 200);
    const checkoutLocked = await checkout(
      new Request("http://localhost/api/store/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ productId: "KC-033", qty: 1 }),
      }),
    );
    assert.equal(checkoutLocked.status, 409);
    sku.shippingCents = 1200;
    const allowed = await cart(
      new Request("http://localhost/api/store/cart", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ productId: "KC-033", qty: 1 }),
      }),
    );
    assert.equal(allowed.status, 200);
    const checkoutAllowed = await checkout(
      new Request("http://localhost/api/store/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ productId: "KC-033", qty: 1, name: "A", email: "a@example.com", line1: "1", city: "C", region: "CA", postal: "94107" }),
      }),
    );
    assert.notEqual(checkoutAllowed.status, 409);
  } finally {
    sku.shippingCents = previous;
    checkoutGate.refused = original;
  }
});
