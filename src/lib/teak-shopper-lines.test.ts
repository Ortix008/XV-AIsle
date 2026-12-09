import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ANDERSON_SKUS, visibleAndersonSkus } from "./anderson-teak";
import { AndersonProduct } from "../components/anderson-product";
import { TeakCheckout } from "../components/teak-checkout";
import { QA_TEST_BANNER } from "./shelf-copy";
import {
  buildStoreCheckoutBody,
  setStripeFetch,
  shopperCardCharge,
  storeCheckoutAddsShippingCharge,
  storeCheckoutUsesManualCapture,
  createCheckoutSession,
} from "./server/stripe";
import {
  TEAK_CARD_CHARGE_LINE,
  TEAK_DESTINATION_ERROR,
  TEAK_SHIPPING_INCLUDED_LINE,
  teakDestinationRefused,
  teakPaymentNote,
  teakShippingIncludedLine,
  teakStripeAddressRefused,
} from "./teak-shopper-lines";

process.env.DATABASE_PATH = join(mkdtempSync(join(tmpdir(), "xvaisle-teak-lines-")), "store.sqlite");

const sampleCheckout = {
  kind: "order" as const,
  accountId: "acct",
  orderId: "ord",
  name: "Aston Kitchen Cart",
  amountCents: 35400,
  quantity: 1,
  successPath: "/shop/return",
  cancelPath: "/shop/KC-033",
};

test("store checkout captures automatically", async () => {
  const { body } = buildStoreCheckoutBody(sampleCheckout);
  assert.equal(body.get("mode"), "payment");
  assert.equal(body.has("capture_method"), false);
  assert.equal(body.has("payment_intent_data[capture_method]"), false);
  assert.equal(storeCheckoutUsesManualCapture(body), false);
  assert.equal(storeCheckoutAddsShippingCharge(), false);
  assert.equal(storeCheckoutAddsShippingCharge(true), false);
  const manual = new URLSearchParams(body);
  manual.set("payment_intent_data[capture_method]", "manual");
  assert.equal(storeCheckoutUsesManualCapture(manual), true);

  const previous = process.env.STRIPE_SECRET_KEY;
  delete process.env.STRIPE_ALLOW_LIVE;
  process.env.STRIPE_SECRET_KEY = "sk_test_capture_check";
  let posted = "";
  setStripeFetch(async (_url, init) => {
    posted = String(init?.body ?? "");
    return Response.json({ id: "cs_test_capture", url: "https://checkout.stripe.com/c/pay/cs_test_capture" });
  });
  try {
    await createCheckoutSession({ ...sampleCheckout, usShippingOnly: true });
    const sent = new URLSearchParams(posted);
    assert.equal(storeCheckoutUsesManualCapture(sent), false);
    assert.equal(sent.get("shipping_address_collection[allowed_countries][0]"), "US");
    assert.equal(sent.has("shipping_options[0][shipping_rate]"), false);
  } finally {
    setStripeFetch(null);
    if (previous === undefined) delete process.env.STRIPE_SECRET_KEY;
    else process.env.STRIPE_SECRET_KEY = previous;
  }
});

test("the payment note follows the server key and only shows when checkout is open", () => {
  const previousKey = process.env.STRIPE_SECRET_KEY;
  const previousLive = process.env.STRIPE_ALLOW_LIVE;
  try {
    delete process.env.STRIPE_SECRET_KEY;
    delete process.env.STRIPE_ALLOW_LIVE;
    assert.equal(shopperCardCharge(), null);
    assert.equal(teakPaymentNote(null, true), null);
    process.env.STRIPE_SECRET_KEY = "sk_test_note";
    assert.equal(shopperCardCharge(), "test");
    assert.equal(teakPaymentNote("test", true), QA_TEST_BANNER);
    assert.equal(teakPaymentNote("test", false), null);
    process.env.STRIPE_SECRET_KEY = "sk_live_note";
    assert.equal(shopperCardCharge(), null);
    assert.equal(teakPaymentNote(shopperCardCharge(), true), null);
    process.env.STRIPE_ALLOW_LIVE = "1";
    assert.equal(shopperCardCharge(), "live");
    assert.equal(teakPaymentNote("live", true), TEAK_CARD_CHARGE_LINE);
    assert.equal(teakPaymentNote("live", false), null);
    process.env.STRIPE_ALLOW_LIVE = "true";
    assert.equal(shopperCardCharge(), null);
  } finally {
    if (previousKey === undefined) delete process.env.STRIPE_SECRET_KEY;
    else process.env.STRIPE_SECRET_KEY = previousKey;
    if (previousLive === undefined) delete process.env.STRIPE_ALLOW_LIVE;
    else process.env.STRIPE_ALLOW_LIVE = previousLive;
  }
});

test("shipping included is hidden unless checkout is open and shipping is exactly 0 with no extra charge", () => {
  assert.equal(TEAK_SHIPPING_INCLUDED_LINE, "Shipping is included in the price.");
  assert.equal(
    teakShippingIncludedLine({ checkoutOpen: true, shippingCents: null, addsShippingCharge: false }),
    null,
  );
  assert.equal(
    teakShippingIncludedLine({ checkoutOpen: false, shippingCents: 0, addsShippingCharge: false }),
    null,
  );
  assert.equal(
    teakShippingIncludedLine({ checkoutOpen: true, shippingCents: 0, addsShippingCharge: false }),
    TEAK_SHIPPING_INCLUDED_LINE,
  );
  assert.equal(
    teakShippingIncludedLine({ checkoutOpen: true, shippingCents: 1, addsShippingCharge: false }),
    null,
  );
  assert.equal(
    teakShippingIncludedLine({ checkoutOpen: true, shippingCents: 0, addsShippingCharge: true }),
    null,
  );
});

test("the 12 teak pages hide the shipping line while shippingCents is null", () => {
  const previousCheckout = process.env.CHECKOUT_OPEN;
  const previousPrices = process.env.SHOW_PRICES;
  process.env.CHECKOUT_OPEN = "1";
  process.env.SHOW_PRICES = "1";
  try {
    const skus = visibleAndersonSkus();
    assert.equal(skus.length, 12);
    for (const sku of skus) {
      assert.equal(sku.shippingCents, null);
      const html = renderToStaticMarkup(createElement(AndersonProduct, { sku, origin: "http://127.0.0.1" }));
      assert.equal(html.includes(TEAK_SHIPPING_INCLUDED_LINE), false, sku.sku);
    }
    const open = skus[0];
    assert.ok(open);
    const shown = renderToStaticMarkup(
      createElement(AndersonProduct, { sku: { ...open, shippingCents: 0 }, origin: "http://127.0.0.1" }),
    );
    assert.equal(shown.includes(TEAK_SHIPPING_INCLUDED_LINE), true);
    const charged = renderToStaticMarkup(
      createElement(AndersonProduct, { sku: { ...open, shippingCents: 1200 }, origin: "http://127.0.0.1" }),
    );
    assert.equal(charged.includes(TEAK_SHIPPING_INCLUDED_LINE), false);
    const form = renderToStaticMarkup(
      createElement(TeakCheckout, {
        productId: open.sku,
        closed: false,
        closedLine: "Email us at {SUPPORT_EMAIL}.",
        supportEmail: "help@example.com",
        paymentNote: QA_TEST_BANNER,
        shippingLine: TEAK_SHIPPING_INCLUDED_LINE,
      }),
    );
    assert.equal(form.includes(TEAK_SHIPPING_INCLUDED_LINE), true);
    assert.equal(form.includes(QA_TEST_BANNER), true);
    const live = renderToStaticMarkup(
      createElement(TeakCheckout, {
        productId: open.sku,
        closed: false,
        closedLine: "Email us at {SUPPORT_EMAIL}.",
        supportEmail: "help@example.com",
        paymentNote: TEAK_CARD_CHARGE_LINE,
      }),
    );
    assert.equal(live.includes(TEAK_CARD_CHARGE_LINE), true);
    assert.equal(live.includes(QA_TEST_BANNER), false);
  } finally {
    if (previousCheckout === undefined) delete process.env.CHECKOUT_OPEN;
    else process.env.CHECKOUT_OPEN = previousCheckout;
    if (previousPrices === undefined) delete process.env.SHOW_PRICES;
    else process.env.SHOW_PRICES = previousPrices;
  }
});

test("teak destinations outside the contiguous US are refused", () => {
  assert.equal(teakDestinationRefused("US", "CA"), false);
  assert.equal(teakDestinationRefused("US", "California"), false);
  assert.equal(teakDestinationRefused("US", ""), false);
  for (const region of ["AK", "ak", "Alaska", "HI", "Hawaii", "PR", "Puerto Rico", "GU", "Guam", "VI", "AS", "MP", "AA", "AE", "AP"]) {
    assert.equal(teakDestinationRefused("US", region), true, region);
  }
  assert.equal(teakDestinationRefused("CA", "ON"), true);
  assert.equal(teakDestinationRefused("United States", "Armed Forces Europe"), true);
  assert.equal(teakStripeAddressRefused(null), false);
  assert.equal(teakStripeAddressRefused({ country: "US", state: "HI" }), true);
  assert.equal(teakStripeAddressRefused({ country: "US", state: "OR" }), false);
});

test("an excluded teak address is refused before Stripe, and a closed checkout still answers 503", async () => {
  const sku = ANDERSON_SKUS.find((item) => item.sku === "KC-033");
  assert.ok(sku);
  const previousShipping = sku.shippingCents;
  const previousCheckout = process.env.CHECKOUT_OPEN;
  const previousPrices = process.env.SHOW_PRICES;
  const previousKey = process.env.STRIPE_SECRET_KEY;
  sku.shippingCents = 0;
  let stripeCalls = 0;
  setStripeFetch(async () => {
    stripeCalls += 1;
    return Response.json({ id: "cs_test_should_not", url: "https://checkout.stripe.com/c/pay/cs_test_should_not" });
  });
  const ship = {
    productId: "KC-033",
    qty: 1,
    name: "A Shopper",
    email: "a@example.com",
    line1: "100 Example Street",
    city: "Sample City",
    postal: "94107",
    country: "US",
  };
  try {
    delete process.env.CHECKOUT_OPEN;
    process.env.SHOW_PRICES = "1";
    delete process.env.STRIPE_SECRET_KEY;
    const { POST } = await import("../app/api/store/checkout/route");
    const closed = await POST(
      new Request("http://127.0.0.1/api/store/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...ship, region: "AK" }),
      }),
    );
    assert.equal(closed.status, 503);
    assert.equal(((await closed.json()) as { error: string }).error, "Card checkout isn't open yet.");

    process.env.CHECKOUT_OPEN = "1";
    const excluded = await POST(
      new Request("http://127.0.0.1/api/store/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...ship, region: "AK" }),
      }),
    );
    assert.equal(excluded.status, 400);
    assert.equal(((await excluded.json()) as { error: string }).error, TEAK_DESTINATION_ERROR);
    assert.equal(stripeCalls, 0);

    const allowed = await POST(
      new Request("http://127.0.0.1/api/store/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...ship, region: "CA" }),
      }),
    );
    assert.equal(allowed.status, 503);
    assert.equal(((await allowed.json()) as { error: string }).error, "Card checkout isn't open yet.");
    assert.equal(stripeCalls, 0);
  } finally {
    sku.shippingCents = previousShipping;
    setStripeFetch(null);
    if (previousCheckout === undefined) delete process.env.CHECKOUT_OPEN;
    else process.env.CHECKOUT_OPEN = previousCheckout;
    if (previousPrices === undefined) delete process.env.SHOW_PRICES;
    else process.env.SHOW_PRICES = previousPrices;
    if (previousKey === undefined) delete process.env.STRIPE_SECRET_KEY;
    else process.env.STRIPE_SECRET_KEY = previousKey;
  }
});
