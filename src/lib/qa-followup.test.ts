import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { ANDERSON_RETURN_BOX, ANDERSON_RETURNS_NOTE, ANDERSON_SKUS } from "./anderson-teak";
import { quoteReturnRefund } from "./anderson-refund";
import { storeStatusLine } from "../components/orders-view";
import { ANDERSON_ORDER_TRACKING, ANDERSON_RETURN_LATE, ANDERSON_SHOP_TRACKING } from "./anderson-copy";
import { RETURNS_EMAILED } from "./return-address";
import { TEAK_NOT_ORDERABLE } from "./teak-order-lock";

process.env.DATABASE_PATH = join(mkdtempSync(join(tmpdir(), "xvaisle-followup-")), "store.sqlite");
delete process.env.DEMO_SEED;
delete process.env.CHECKOUT_OPEN;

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
  assert.equal(ANDERSON_RETURN_BOX, "Once it's put together or glued, it can't come back.");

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
  assert.equal(summary.eta, ANDERSON_ORDER_TRACKING);
  assert.equal(summary.eta.includes("days"), false);
});

test("Anderson cart and checkout stay locked until a shipping amount is set", async () => {
  const { checkoutGate } = await import("./checkout-gate");
  const original = checkoutGate.refused;
  checkoutGate.refused = () => false;
  const previousPrices = process.env.SHOW_PRICES;
  const previousCheckout = process.env.CHECKOUT_OPEN;
  process.env.SHOW_PRICES = "1";
  process.env.CHECKOUT_OPEN = "1";
  const previousStripe = process.env.STRIPE_SECRET_KEY;
  process.env.STRIPE_SECRET_KEY = "sk_test_cart_gate";
  const sku = ANDERSON_SKUS.find((item) => item.sku === "KC-033");
  assert.ok(sku);
  const previous = sku.shippingCents;
  sku.shippingCents = null;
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
    if (previousPrices === undefined) delete process.env.SHOW_PRICES;
    else process.env.SHOW_PRICES = previousPrices;
    if (previousCheckout === undefined) delete process.env.CHECKOUT_OPEN;
    else process.env.CHECKOUT_OPEN = previousCheckout;
    if (previousStripe === undefined) delete process.env.STRIPE_SECRET_KEY;
    else process.env.STRIPE_SECRET_KEY = previousStripe;
  }
});

test("operator box rules and delivery cost apply only to Anderson orders", async () => {
  const { RefundQuote } = await import("../components/orders-view");
  const plain = renderToStaticMarkup(
    createElement(RefundQuote, {
      order: {
        refundQuote: {
          productId: "pan-1",
          itemCents: 4000,
          taxCents: 320,
          anderson: false,
          deliveredAt: delivered,
          quotedAt: delivered + DAY,
        },
      } as never,
      deliveryCost: "10",
      onDeliveryCost: () => undefined,
      unassembled: false,
      originalBox: false,
      onUnassembled: () => undefined,
      onOriginalBox: () => undefined,
    }),
  );
  assert.equal(plain.includes("Unassembled"), false);
  assert.equal(plain.includes("In original box"), false);
  assert.equal(plain.includes("Original delivery cost"), false);
  assert.equal(plain.includes(ANDERSON_RETURN_BOX), false);
  assert.equal(plain.includes("$43.20"), true);

  const late = renderToStaticMarkup(
    createElement(RefundQuote, {
      order: {
        refundQuote: {
          productId: "KC-033",
          itemCents: 10000,
          taxCents: 0,
          anderson: true,
          deliveredAt: delivered,
          quotedAt: delivered + 15 * DAY,
        },
      } as never,
      deliveryCost: "",
      onDeliveryCost: () => undefined,
      unassembled: false,
      originalBox: false,
      onUnassembled: () => undefined,
      onOriginalBox: () => undefined,
    }),
  );
  assert.equal(late.includes(ANDERSON_RETURN_LATE), true);
  assert.equal(late.includes(ANDERSON_RETURN_BOX), false);
});

test("a locked Anderson item shows the shared not-orderable line", async () => {
  const { TeakCheckout } = await import("../components/teak-checkout");
  const html = renderToStaticMarkup(
    createElement(TeakCheckout, {
      productId: "KC-033",
      closed: false,
      closedLine: "Email us at {SUPPORT_EMAIL}.",
      supportEmail: "help@example.com",
      canOrder: false,
    }),
  );
  assert.equal(html.replaceAll("&#x27;", "'").includes(TEAK_NOT_ORDERABLE), true);
  assert.equal(html.includes("ap-closed-panel"), true);
  const closed = renderToStaticMarkup(
    createElement(TeakCheckout, {
      productId: "KC-033",
      closed: true,
      closedLine: "Email us at {SUPPORT_EMAIL}.",
      supportEmail: "help@example.com",
      canOrder: false,
    }),
  );
  assert.equal(closed.includes("help@example.com.</a>"), false);
  assert.equal(closed.includes(">help@example.com</a>"), true);
});

test("closed checkout leaves Anderson shop pages out of the sitemap and drops the day window", async () => {
  const { andersonShopHiddenFromIndex, andersonShopRobots, shopProductShipLine } = await import("./server/anderson-window");
  const { sitemapListsProduct } = await import("../app/sitemap");
  assert.equal(andersonShopHiddenFromIndex("KC-033"), true);
  assert.equal(andersonShopHiddenFromIndex("pan-1"), false);
  assert.deepEqual(andersonShopRobots("KC-033"), { index: false, follow: false });
  assert.equal(andersonShopRobots("pan-1"), undefined);
  assert.equal(
    sitemapListsProduct({
      productId: "KC-033",
      supplierName: "Anderson Teak",
      published: true,
      image: "/anderson/KC-033-800.webp",
      shipsFrom: "United States",
      supplierUsConfirmed: true,
    }),
    false,
  );
  const anderson = shopProductShipLine({
    productId: "KC-033",
    supplierName: "Anderson Teak",
    supplierUsConfirmed: true,
    shipsFrom: "United States",
    shipDaysMin: 2,
    shipDaysMax: 2,
  });
  assert.equal(anderson, ANDERSON_SHOP_TRACKING);
  assert.equal(anderson.includes("day"), false);
  const other = shopProductShipLine({
    productId: "pan-1",
    supplierName: "Northwharf",
    supplierUsConfirmed: true,
    shipsFrom: "United States",
    shipDaysMin: 2,
    shipDaysMax: 4,
  });
  assert.equal(other, "Tracking emailed when it ships.");
});

test("closed checkout GET returns 503 before Stripe", async () => {
  const { GET } = await import("../app/api/store/checkout/route");
  const response = await GET(new Request("http://localhost/api/store/checkout?session_id=cs_test_closed"));
  assert.equal(response.status, 503);
  assert.equal(((await response.json()) as { error: string }).error, "Card checkout isn't open yet.");
});
