import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  ANDERSON_DAMAGE_LINE,
  ANDERSON_FEE_GLANCE,
  ANDERSON_INCLUDED_REFUND,
  andersonReturnsFee,
  ANDERSON_RETURN_BOX,
  ANDERSON_RETURN_WINDOW,
  ANDERSON_RETURNS_HEADING,
  ANDERSON_RETURNS_NOTE,
  ANDERSON_SKUS,
  ANDERSON_TAX_REFUND,
  DELIVERY_ESTIMATE_NOTE,
  DELIVERY_HEADING,
  DELIVERY_HOLIDAY,
  DELIVERY_SHIPS_FROM,
  DELIVERY_TRACKING,
  deliveryLeadLine,
  visibleAndersonSkus,
} from "./anderson-teak";
import { AndersonProduct, AndersonProductTerms } from "../components/anderson-product";
import { ProductBuy } from "../components/product-buy";
import { TeakCheckout } from "../components/teak-checkout";
import { isPricedTeakSku } from "./sku-price";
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
  TEAK_DESTINATION_DESK_NOTE,
  TEAK_EXCLUDED_ADDRESS,
  TEAK_PAYMENT_UNAVAILABLE_LINE,
  TEAK_SHIPPING_INCLUDED_LINE,
  TEAK_US_ONLY_ERROR,
  teakDestinationDeskNote,
  teakDestinationMessage,
  teakStreetLineRefused,
  teakStreetLinesRefused,
  teakDestinationRefused,
  teakPaymentNote,
  teakShippingIncludedLine,
  teakStripeAddressRefused,
  teakStripeDestinationShouldFlag,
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
    assert.equal(teakPaymentNote(null, true), TEAK_PAYMENT_UNAVAILABLE_LINE);
    assert.equal(teakPaymentNote(null, false), null);
    process.env.STRIPE_SECRET_KEY = "sk_test_note";
    assert.equal(shopperCardCharge(), "test");
    assert.equal(teakPaymentNote("test", true), QA_TEST_BANNER);
    assert.equal(teakPaymentNote("test", false), null);
    process.env.STRIPE_SECRET_KEY = "sk_live_note";
    assert.equal(shopperCardCharge(), null);
    assert.equal(teakPaymentNote(shopperCardCharge(), true), TEAK_PAYMENT_UNAVAILABLE_LINE);
    process.env.STRIPE_ALLOW_LIVE = "1";
    assert.equal(shopperCardCharge(), "live");
    assert.equal(teakPaymentNote("live", true), TEAK_CARD_CHARGE_LINE);
    assert.equal(teakPaymentNote("live", false), null);
    process.env.STRIPE_ALLOW_LIVE = "true";
    assert.equal(shopperCardCharge(), null);
    assert.equal(teakPaymentNote(shopperCardCharge(), true), TEAK_PAYMENT_UNAVAILABLE_LINE);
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

test("the 12 teak pages include shipping and show the line when checkout is open", () => {
  const previousCheckout = process.env.CHECKOUT_OPEN;
  const previousPrices = process.env.SHOW_PRICES;
  process.env.CHECKOUT_OPEN = "1";
  process.env.SHOW_PRICES = "1";
  try {
    const skus = visibleAndersonSkus();
    assert.equal(skus.length, 8);
    for (const sku of skus) {
      assert.equal(sku.shippingCents, 0, sku.sku);
      if (!isPricedTeakSku(sku.sku)) continue;
      const html = renderToStaticMarkup(createElement(AndersonProduct, { sku, origin: "http://127.0.0.1" }));
      assert.equal(html.includes(TEAK_SHIPPING_INCLUDED_LINE), true, sku.sku);
      assert.equal(html.includes("This item isn't available to order yet."), false, sku.sku);
    }
    const open = skus.find((sku) => isPricedTeakSku(sku.sku));
    assert.ok(open);
    delete process.env.CHECKOUT_OPEN;
    const closed = renderToStaticMarkup(createElement(AndersonProduct, { sku: open, origin: "http://127.0.0.1" }));
    assert.equal(closed.includes(`<p class="ap-facts">${TEAK_SHIPPING_INCLUDED_LINE}</p>`), false);
    process.env.CHECKOUT_OPEN = "1";
    const shown = renderToStaticMarkup(
      createElement(AndersonProduct, { sku: { ...open, shippingCents: 0 }, origin: "http://127.0.0.1" }),
    );
    assert.equal(shown.includes(TEAK_SHIPPING_INCLUDED_LINE), true);
    const charged = renderToStaticMarkup(
      createElement(AndersonProduct, { sku: { ...open, shippingCents: 1200 }, origin: "http://127.0.0.1" }),
    );
    assert.equal(charged.includes(`<p class="ap-facts">${TEAK_SHIPPING_INCLUDED_LINE}</p>`), false);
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
  const previousLive = process.env.STRIPE_ALLOW_LIVE;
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
    assert.equal(((await excluded.json()) as { error: string }).error, TEAK_EXCLUDED_ADDRESS);
    assert.equal(stripeCalls, 0);

    const abroad = await POST(
      new Request("http://127.0.0.1/api/store/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...ship, region: "ON", country: "CA" }),
      }),
    );
    assert.equal(abroad.status, 400);
    assert.equal(((await abroad.json()) as { error: string }).error, TEAK_US_ONLY_ERROR);

    const allowed = await POST(
      new Request("http://127.0.0.1/api/store/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...ship, region: "CA" }),
      }),
    );
    assert.equal(allowed.status, 503);
    assert.equal(((await allowed.json()) as { error: string }).error, TEAK_PAYMENT_UNAVAILABLE_LINE);
    assert.equal(stripeCalls, 0);

    process.env.STRIPE_SECRET_KEY = "sk_live_not_allowed";
    delete process.env.STRIPE_ALLOW_LIVE;
    const liveBlocked = await POST(
      new Request("http://127.0.0.1/api/store/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...ship, region: "CA" }),
      }),
    );
    assert.equal(liveBlocked.status, 503);
    assert.equal(((await liveBlocked.json()) as { error: string }).error, TEAK_PAYMENT_UNAVAILABLE_LINE);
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
    if (previousLive === undefined) delete process.env.STRIPE_ALLOW_LIVE;
    else process.env.STRIPE_ALLOW_LIVE = previousLive;
  }
});

test("a teak session locks the validated address and a non-teak session still limits countries to the US", () => {
  const teak = buildStoreCheckoutBody({
    ...sampleCheckout,
    prefilledShipping: {
      name: "A Shopper",
      line1: "100 Example Street",
      line2: "",
      city: "Sample City",
      state: "CA",
      postal: "94107",
      country: "US",
    },
  });
  for (const key of teak.body.keys()) {
    assert.equal(key.startsWith("shipping_address_collection"), false, key);
  }
  assert.equal(teak.body.get("payment_intent_data[shipping][name]"), "A Shopper");
  assert.equal(teak.body.get("payment_intent_data[shipping][address][line1]"), "100 Example Street");
  assert.equal(teak.body.get("payment_intent_data[shipping][address][line2]"), "");
  assert.equal(teak.body.get("payment_intent_data[shipping][address][city]"), "Sample City");
  assert.equal(teak.body.get("payment_intent_data[shipping][address][state]"), "CA");
  assert.equal(teak.body.get("payment_intent_data[shipping][address][postal_code]"), "94107");
  assert.equal(teak.body.get("payment_intent_data[shipping][address][country]"), "US");
  assert.equal(storeCheckoutUsesManualCapture(teak.body), false);

  const nonTeak = buildStoreCheckoutBody({
    ...sampleCheckout,
    prefilledShipping: {
      name: "A Shopper",
      line1: "100 Example Street",
      line2: "",
      city: "Atlanta",
      state: "GA",
      postal: "30303",
      country: "US",
    },
  });
  assert.equal(nonTeak.body.get("shipping_address_collection[allowed_countries][0]"), null);
  assert.equal(nonTeak.body.get("payment_intent_data[shipping][address][state]"), "GA");
  assert.equal(nonTeak.body.get("payment_intent_data[shipping][address][country]"), "US");
});

test("an empty Stripe shipping address does not flag a teak order", () => {
  const stored = { country: "US", region: "CA" };
  assert.equal(teakStripeDestinationShouldFlag("KC-033", stored, null), false);
  assert.equal(teakStripeDestinationShouldFlag("KC-033", stored, { country: "", state: "" }), false);
  assert.equal(teakStripeDestinationShouldFlag("KC-033", stored, { country: "US", state: "CA" }), false);
  assert.equal(teakStripeDestinationShouldFlag("KC-033", stored, { country: "US", state: "AK" }), true);
  assert.equal(teakStripeDestinationShouldFlag("pan-1", stored, { country: "US", state: "AK" }), true);
  assert.equal(teakStripeDestinationShouldFlag("pan-1", stored, { country: "US", state: "CA" }), false);
});

test("card payment unavailable shows the fallback and disables the order button", () => {
  const previousCheckout = process.env.CHECKOUT_OPEN;
  const previousPrices = process.env.SHOW_PRICES;
  const previousKey = process.env.STRIPE_SECRET_KEY;
  const previousLive = process.env.STRIPE_ALLOW_LIVE;
  const sku = visibleAndersonSkus()[0];
  assert.ok(sku);
  const orderable = { ...sku, shippingCents: 0 };
  process.env.CHECKOUT_OPEN = "1";
  process.env.SHOW_PRICES = "1";
  try {
    delete process.env.STRIPE_SECRET_KEY;
    delete process.env.STRIPE_ALLOW_LIVE;
    const textOf = (html: string) => html.replaceAll("&#x27;", "'");
    const missing = renderToStaticMarkup(createElement(AndersonProduct, { sku: orderable, origin: "http://127.0.0.1" }));
    assert.equal(textOf(missing).includes(TEAK_PAYMENT_UNAVAILABLE_LINE), true);
    assert.equal(missing.includes(QA_TEST_BANNER), false);
    assert.match(missing, /<button[^>]*disabled[^>]*aria-disabled="true"/);

    process.env.STRIPE_SECRET_KEY = "sk_live_blocked";
    const blocked = renderToStaticMarkup(createElement(AndersonProduct, { sku: orderable, origin: "http://127.0.0.1" }));
    assert.equal(textOf(blocked).includes(TEAK_PAYMENT_UNAVAILABLE_LINE), true);
    assert.match(blocked, /<button[^>]*disabled[^>]*aria-disabled="true"/);

    process.env.STRIPE_SECRET_KEY = "sk_test_ready";
    const ready = renderToStaticMarkup(createElement(AndersonProduct, { sku: orderable, origin: "http://127.0.0.1" }));
    assert.equal(textOf(ready).includes(TEAK_PAYMENT_UNAVAILABLE_LINE), false);
    assert.equal(ready.includes(QA_TEST_BANNER), true);
    assert.equal(ready.includes('aria-disabled="true"'), false);
  } finally {
    if (previousCheckout === undefined) delete process.env.CHECKOUT_OPEN;
    else process.env.CHECKOUT_OPEN = previousCheckout;
    if (previousPrices === undefined) delete process.env.SHOW_PRICES;
    else process.env.SHOW_PRICES = previousPrices;
    if (previousKey === undefined) delete process.env.STRIPE_SECRET_KEY;
    else process.env.STRIPE_SECRET_KEY = previousKey;
    if (previousLive === undefined) delete process.env.STRIPE_ALLOW_LIVE;
    else process.env.STRIPE_ALLOW_LIVE = previousLive;
  }
  assert.equal(
    TEAK_EXCLUDED_ADDRESS,
    "Sorry, this item can't ship to that address. We can deliver it to street addresses in the contiguous U.S. only, not to Alaska, Hawaii, U.S. territories, PO boxes or APO/FPO addresses.",
  );
  assert.equal(teakDestinationMessage("US", "AK"), TEAK_EXCLUDED_ADDRESS);
  assert.equal(teakDestinationMessage("US", "HI"), TEAK_EXCLUDED_ADDRESS);
  assert.equal(teakDestinationMessage("CA", "ON"), TEAK_US_ONLY_ERROR);
  assert.equal(teakDestinationDeskNote("destination"), TEAK_DESTINATION_DESK_NOTE);
  assert.equal(teakDestinationDeskNote("review"), null);
});

test("state names, trailing codes, and excluded ZIP prefixes are refused, and contiguous ZIPs are allowed", () => {
  const refused = [
    "alaska",
    "Hawaii",
    "Puerto Rico",
    "Puerto-Rico",
    "puerto rico",
    "Guam",
    "U.S. Virgin Islands",
    "Virgin Islands",
    "American Samoa",
    "Northern Mariana Islands",
    "Anchorage AK",
  ];
  for (const region of refused) {
    assert.equal(teakDestinationMessage("US", region, "10001"), TEAK_EXCLUDED_ADDRESS, region);
  }
  const prefixes = [
    ...Array.from({ length: 5 }, (_, index) => String(995 + index)),
    "967",
    "968",
    "006",
    "007",
    "009",
    "008",
    "969",
    ...Array.from({ length: 10 }, (_, index) => String(90 + index).padStart(3, "0")),
    "340",
    ...Array.from({ length: 5 }, (_, index) => String(962 + index)),
  ];
  for (const prefix of prefixes) {
    const zip = `${prefix}01`;
    assert.equal(teakDestinationMessage("US", "FL", zip), TEAK_EXCLUDED_ADDRESS, prefix);
    assert.equal(teakDestinationMessage("US", "FL", `  ${zip}-1234  `), TEAK_EXCLUDED_ADDRESS, `${prefix} zip+4`);
  }
  assert.equal(teakDestinationMessage("US", "HI", "96799"), TEAK_EXCLUDED_ADDRESS, "96799");
  assert.equal(teakDestinationMessage("US", "FL", "99501"), TEAK_EXCLUDED_ADDRESS, "FL with an Alaska ZIP");
  for (const [region, zip] of [
    ["NY", "10001"],
    ["FL", "32801"],
    ["CA", "90210"],
    ["WA", "98101"],
    ["FL", "33101"],
  ] as const) {
    assert.equal(teakDestinationMessage("US", region, zip), null, `${region} ${zip}`);
  }
  for (const region of ["AK - Anchorage", "Anchorage, AK", "ak anchorage", "Honolulu HI 96815", "PR San Juan", "Guam (GU)"]) {
    assert.equal(teakDestinationMessage("US", region, "10001"), TEAK_EXCLUDED_ADDRESS, region);
  }
  for (const region of ["Oklahoma", "Arkansas", "Oak Park, IL", "Ohio", "Michigan", "Virginia", "West Virginia"]) {
    assert.equal(teakDestinationMessage("US", region, "10001"), null, region);
  }
  assert.equal(teakDestinationMessage("US", "FL", "09901"), TEAK_EXCLUDED_ADDRESS, "099");
});

test("PO box and military street lines are refused, ordinary street words are not", () => {
  const refused = ["POB 12", "P.O.B. 12", "Post Office Box 12", "P O Box 12", "Box 123", "po box 4", "APO AE 09012"];
  const allowed = ["Boxwood Ln", "Xbox Way", "1 Ocean Dr"];
  for (const line of refused) {
    assert.equal(teakStreetLineRefused(line), true, line);
    assert.equal(teakDestinationMessage("US", "FL", "33101", line), TEAK_EXCLUDED_ADDRESS, line);
  }
  for (const line of allowed) {
    assert.equal(teakStreetLineRefused(line), false, line);
    assert.equal(teakDestinationMessage("US", "FL", "33101", line), null, line);
  }
});

test("a bare box number is refused on line 1 or line 2", () => {
  const refused = [
    { line1: "Box 123", line2: "" },
    { line1: "100 S Orange Ave", line2: "Box 123" },
    { line1: "100 S Orange Ave", line2: "box 45" },
  ];
  const allowed = ["123 Boxwood Ln", "1 Xbox Way", "12 Box Road", "3 Boxing Gym Rd", "5 Apollo St"];
  for (const row of refused) {
    assert.equal(teakStreetLinesRefused([row.line1, row.line2]), true, row.line2 || row.line1);
    assert.equal(
      teakStripeAddressRefused({ country: "US", state: "FL", postal_code: "32801", line1: row.line1, line2: row.line2 }),
      true,
      row.line2 || row.line1,
    );
  }
  for (const line1 of allowed) {
    assert.equal(teakStreetLinesRefused([line1, ""]), false, line1);
    assert.equal(
      teakStripeAddressRefused({ country: "US", state: "FL", postal_code: "32801", line1, line2: "" }),
      false,
      line1,
    );
  }
});

test("country names with dots and spaces still count as the US, and other countries stay refused", () => {
  for (const country of ["US", "USA", "U.S.", "U.S.A.", "United States", "United States of America", "  u.s.a.  "]) {
    assert.equal(teakDestinationMessage(country, "NY", "10001"), null, country);
  }
  assert.equal(teakDestinationMessage("Canada", "ON", "M5V 2T6"), TEAK_US_ONLY_ERROR);
  assert.equal(teakDestinationMessage("Mexico", "MX", "01000"), TEAK_US_ONLY_ERROR);
});

test("the shop sku page and the aisle page share the teak returns, delivery, and holiday text", () => {
  const sku = visibleAndersonSkus().find((item) => item.sku === "KC-033");
  assert.ok(sku);
  assert.equal(typeof sku.leadBusinessDays, "number");
  const textOf = (html: string) => html.replaceAll("&#x27;", "'");
  const aisle = textOf(renderToStaticMarkup(createElement(AndersonProduct, { sku, origin: "http://127.0.0.1" })));
  const shop = textOf(
    renderToStaticMarkup(
      createElement(AndersonProductTerms, { leadBusinessDays: sku.leadBusinessDays, shippingCents: sku.shippingCents }),
    ),
  );
  const lines = [
    ANDERSON_RETURNS_HEADING,
    andersonReturnsFee(sku.shippingCents),
    ANDERSON_INCLUDED_REFUND,
    ANDERSON_TAX_REFUND,
    ANDERSON_DAMAGE_LINE,
    ANDERSON_RETURN_BOX,
    ANDERSON_RETURN_WINDOW,
    ANDERSON_RETURNS_NOTE,
    DELIVERY_HEADING,
    DELIVERY_SHIPS_FROM,
    deliveryLeadLine(sku.leadBusinessDays ?? 0),
    DELIVERY_ESTIMATE_NOTE,
    DELIVERY_TRACKING,
    DELIVERY_HOLIDAY,
  ];
  for (const line of lines) {
    assert.equal(aisle.includes(line), true, line);
    assert.equal(shop.includes(line), true, line);
  }
  assert.equal(aisle.includes(ANDERSON_FEE_GLANCE), false);
  assert.equal(shop.includes(ANDERSON_FEE_GLANCE), false);
  const kept = textOf(
    renderToStaticMarkup(createElement(AndersonProductTerms, { leadBusinessDays: sku.leadBusinessDays, shippingCents: null })),
  );
  const charged = textOf(
    renderToStaticMarkup(createElement(AndersonProductTerms, { leadBusinessDays: sku.leadBusinessDays, shippingCents: 1200 })),
  );
  assert.equal(kept.includes(ANDERSON_FEE_GLANCE), true);
  assert.equal(kept.includes(ANDERSON_INCLUDED_REFUND), false);
  assert.equal(charged.includes(ANDERSON_FEE_GLANCE), true);
  assert.equal(charged.includes(ANDERSON_INCLUDED_REFUND), false);
});

test("the shop sku page shows the same payment fallback as the product page", () => {
  const previousCheckout = process.env.CHECKOUT_OPEN;
  const previousPrices = process.env.SHOW_PRICES;
  const previousKey = process.env.STRIPE_SECRET_KEY;
  const sku = visibleAndersonSkus().find((item) => item.sku === "KC-033");
  assert.ok(sku);
  const orderable = { ...sku, shippingCents: 0 };
  process.env.CHECKOUT_OPEN = "1";
  process.env.SHOW_PRICES = "1";
  delete process.env.STRIPE_SECRET_KEY;
  try {
    const textOf = (html: string) => html.replaceAll("&#x27;", "'");
    const aisle = textOf(renderToStaticMarkup(createElement(AndersonProduct, { sku: orderable, origin: "http://127.0.0.1" })));
    const shop = textOf(
      renderToStaticMarkup(
        createElement(ProductBuy, {
          listing: {
            productId: orderable.sku,
            sku: orderable.sku,
            title: orderable.name,
            description: orderable.hook,
            image: orderable.image.src,
            supplierName: "Anderson Teak",
            priceCents: orderable.mapCents,
          },
          returnNote: "Returns go back to Anderson Teak's US warehouse.",
          shareHref: "https://x.com/intent/post",
          showPrices: true,
          paymentNote: TEAK_PAYMENT_UNAVAILABLE_LINE,
          payDisabled: true,
        }),
      ),
    );
    assert.equal(aisle.includes(TEAK_PAYMENT_UNAVAILABLE_LINE), true);
    assert.equal(shop.includes(TEAK_PAYMENT_UNAVAILABLE_LINE), true);
    assert.equal(shop.includes(TEAK_EXCLUDED_ADDRESS), false);
    assert.match(shop, /disabled/);
    assert.match(shop, /aria-disabled="true"/);
    assert.equal(shop.includes("You can start a return within"), true);
    assert.equal(aisle.includes("Returns go back to Anderson Teak's US warehouse."), true);
  } finally {
    if (previousCheckout === undefined) delete process.env.CHECKOUT_OPEN;
    else process.env.CHECKOUT_OPEN = previousCheckout;
    if (previousPrices === undefined) delete process.env.SHOW_PRICES;
    else process.env.SHOW_PRICES = previousPrices;
    if (previousKey === undefined) delete process.env.STRIPE_SECRET_KEY;
    else process.env.STRIPE_SECRET_KEY = previousKey;
  }
});

test("catalog and structured data stay out of stock when checkout is closed or teak is locked", async () => {
  const previousCheckout = process.env.CHECKOUT_OPEN;
  const previousPrices = process.env.SHOW_PRICES;
  const { andersonOfferJsonLd } = await import("./anderson-teak");
  const { productShopperJsonLd } = await import("./shop-prices");
  const sku = visibleAndersonSkus().find((item) => item.sku === "KC-033");
  assert.ok(sku);
  const lockedOffer = andersonOfferJsonLd({ ...sku, shippingCents: 0 }, "http://127.0.0.1", true, false);
  const lockedOffers = lockedOffer.offers as { availability: string };
  assert.equal(lockedOffers.availability, "https://schema.org/OutOfStock");
  assert.equal(JSON.stringify(lockedOffer).includes("InStock"), false);
  const hiddenOffer = andersonOfferJsonLd(sku, "http://127.0.0.1", false, false);
  assert.equal("offers" in hiddenOffer, false);
  const shopOffer = productShopperJsonLd({ name: "Cart", url: "http://127.0.0.1/shop/KC-033", priceCents: 35400 }, true, false);
  assert.equal((shopOffer.offers as { availability: string }).availability, "https://schema.org/OutOfStock");
  try {
    delete process.env.CHECKOUT_OPEN;
    process.env.SHOW_PRICES = "1";
    const { GET } = await import("../app/api/store/catalog/route");
    const closed = (await (await GET()).json()) as { products: { id: string; availability: string }[] };
    const closedItem = closed.products.find((item) => item.id === "KC-033");
    assert.ok(closedItem);
    assert.equal(closedItem.availability, "out of stock");
    process.env.CHECKOUT_OPEN = "1";
    const open = (await (await GET()).json()) as { products: { id: string; availability: string }[] };
    const openItem = open.products.find((item) => item.id === "KC-033");
    assert.ok(openItem);
    assert.equal(closedItem.availability, "out of stock");
    const { itemOrderable } = await import("./server/price-visibility");
    assert.equal(itemOrderable("KC-033"), true);
  } finally {
    if (previousCheckout === undefined) delete process.env.CHECKOUT_OPEN;
    else process.env.CHECKOUT_OPEN = previousCheckout;
    if (previousPrices === undefined) delete process.env.SHOW_PRICES;
    else process.env.SHOW_PRICES = previousPrices;
  }
});

test("the order layer stores US for every accepted country spelling and refuses other countries", async () => {
  const { createPendingOrder } = await import("./server/store");
  const { getDb } = await import("./server/db");
  getDb()
    .prepare(
      `INSERT INTO listings (
         product_id, account_id, sku, title, description, price_cents, image,
         supplier_name, supplier_origin, ships_from, supplier_us_confirmed, supplier_account_id,
         ship_days_min, ship_days_max, published, hidden_from_shop, stock_cap, stock_on_hand
       ) VALUES (
         'ship-pan', 'acct', 'SHIP', 'Ship pan', 'A pan', 5000, '/pan.webp',
         'Mill Co', 'United States', 'Austin, TX', 1, 'sup-1',
         1, 3, 1, 0, 20, 20
       )`,
    )
    .run();
  const ship = {
    name: "Ada Lovelace",
    email: "ada@example.com",
    line1: "1 Market Street",
    city: "San Francisco",
    region: "CA",
    postal: "94107",
  };
  for (const country of ["US", "USA", "U.S.", "U.S.A.", "United States", "United States of America"]) {
    const created = createPendingOrder({ productId: "ship-pan", qty: 1, ship: { ...ship, country } });
    assert.equal("error" in created, false, `${country} ${"error" in created ? created.error : ""}`);
    if (!("error" in created)) assert.equal(created.order.shipCountry, "US", country);
  }
  for (const country of ["Canada", "MX"]) {
    const created = createPendingOrder({ productId: "ship-pan", qty: 1, ship: { ...ship, country } });
    assert.equal("error" in created, true, country);
    if ("error" in created) assert.equal(created.error, "This store ships in the US.");
  }
});
