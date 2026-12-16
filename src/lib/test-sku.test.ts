import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { marginGuard } from "./server/money-flow";
import { minRetailCents } from "./server/fees";
import {
  TEST_SKU_ID,
  TEST_SKU_PRICE_CENTS,
  TEST_SKU_TITLE,
  decodeTestSkuToken,
  testSkuCheckoutOpen,
  testSkuPageMetadata,
  testSkuTokenMatches,
} from "./test-sku";
import { shopperCheckoutRefused } from "./shop-buying";
import { shopperSkuCheckoutRefused } from "./teak-buy";
import { OWN_STORE_ACCOUNT } from "./server/anderson-shelf";
import { applyRefund, settleCheckoutSession } from "./server/ledger";
import { orderChargeCents } from "./order-total";

const DUMMY_TOKEN = "dummy-token-value-24chars";

process.env.DATABASE_PATH = join(mkdtempSync(join(tmpdir(), "xvaisle-test-sku-")), "store.sqlite");

function restore(name: string, previous: string | undefined) {
  if (previous === undefined) delete process.env[name];
  else process.env[name] = previous;
}

test("other products stay refused when SHOW_PRICES is unset", () => {
  const previousPrices = process.env.SHOW_PRICES;
  const previousCheckout = process.env.CHECKOUT_OPEN;
  try {
    delete process.env.SHOW_PRICES;
    process.env.CHECKOUT_OPEN = "1";
    assert.equal(shopperCheckoutRefused(), true);
    assert.equal(shopperSkuCheckoutRefused({ productId: "SPA-3120", token: DUMMY_TOKEN }), true);
    assert.equal(shopperSkuCheckoutRefused({ productId: "KC-033", token: DUMMY_TOKEN }), false);
  } finally {
    restore("SHOW_PRICES", previousPrices);
    restore("CHECKOUT_OPEN", previousCheckout);
  }
});

test("the test SKU is allowed when the flag is 1 and the token matches", () => {
  const previousPrices = process.env.SHOW_PRICES;
  const previousCheckout = process.env.CHECKOUT_OPEN;
  const previousEnabled = process.env.TEST_SKU_ENABLED;
  const previousToken = process.env.TEST_SKU_TOKEN;
  try {
    delete process.env.SHOW_PRICES;
    delete process.env.CHECKOUT_OPEN;
    process.env.TEST_SKU_ENABLED = "1";
    process.env.TEST_SKU_TOKEN = DUMMY_TOKEN;
    assert.equal(shopperCheckoutRefused({ productId: TEST_SKU_ID, token: DUMMY_TOKEN }), false);
    assert.equal(testSkuCheckoutOpen(TEST_SKU_ID, DUMMY_TOKEN), true);
  } finally {
    restore("SHOW_PRICES", previousPrices);
    restore("CHECKOUT_OPEN", previousCheckout);
    restore("TEST_SKU_ENABLED", previousEnabled);
    restore("TEST_SKU_TOKEN", previousToken);
  }
});

test("the test SKU is refused when the flag is off, the token is unset, or the token is wrong", () => {
  const previousEnabled = process.env.TEST_SKU_ENABLED;
  const previousToken = process.env.TEST_SKU_TOKEN;
  try {
    process.env.TEST_SKU_TOKEN = DUMMY_TOKEN;
    delete process.env.TEST_SKU_ENABLED;
    assert.equal(testSkuTokenMatches(DUMMY_TOKEN), false);
    assert.equal(shopperCheckoutRefused({ productId: TEST_SKU_ID, token: DUMMY_TOKEN }), true);
    process.env.TEST_SKU_ENABLED = "1";
    delete process.env.TEST_SKU_TOKEN;
    assert.equal(testSkuTokenMatches(DUMMY_TOKEN), false);
    process.env.TEST_SKU_TOKEN = DUMMY_TOKEN;
    assert.equal(testSkuTokenMatches(`${DUMMY_TOKEN}x`), false);
    assert.equal(testSkuTokenMatches("short"), false);
    assert.equal(testSkuTokenMatches(null), false);
  } finally {
    restore("TEST_SKU_ENABLED", previousEnabled);
    restore("TEST_SKU_TOKEN", previousToken);
  }
});

test("the checkout API 404s the test SKU unless the flag and token match", async () => {
  const previousPrices = process.env.SHOW_PRICES;
  const previousCheckout = process.env.CHECKOUT_OPEN;
  const previousEnabled = process.env.TEST_SKU_ENABLED;
  const previousToken = process.env.TEST_SKU_TOKEN;
  const previousStripe = process.env.STRIPE_SECRET_KEY;
  delete process.env.SHOW_PRICES;
  process.env.CHECKOUT_OPEN = "1";
  process.env.TEST_SKU_ENABLED = "1";
  process.env.TEST_SKU_TOKEN = DUMMY_TOKEN;
  try {
    const { getDb } = await import("./server/db");
    const { POST } = await import("../app/api/store/checkout/route");
    const post = (productId: string, token?: string) =>
      POST(
        new Request("http://127.0.0.1/api/store/checkout", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ productId, qty: 1, token }),
        }),
      );
    const other = await post("KC-033");
    assert.equal(other.status, 503);
    delete process.env.CHECKOUT_OPEN;
  const before = getDb().prepare("SELECT COUNT(*) AS n FROM orders").get() as { n: number };
  const allowed = await post(TEST_SKU_ID, DUMMY_TOKEN);
  const after = getDb().prepare("SELECT COUNT(*) AS n FROM orders").get() as { n: number };
  assert.equal(allowed.status, 503);
  assert.equal(after.n, before.n);
  process.env.STRIPE_SECRET_KEY = "sk_test_checkout_test_sku_dummy";
  const named = await post(TEST_SKU_ID, DUMMY_TOKEN);
  delete process.env.STRIPE_SECRET_KEY;
  assert.equal(named.status, 400);
  const still = getDb().prepare("SELECT COUNT(*) AS n FROM orders").get() as { n: number };
  assert.equal(still.n, before.n);
  const otherWithToken = await post("KC-033", DUMMY_TOKEN);
  assert.equal(otherWithToken.status, 503);
    const wrong = await post(TEST_SKU_ID, `${DUMMY_TOKEN}no`);
    assert.equal(wrong.status, 404);
    assert.equal(await wrong.text(), "Not found");
    delete process.env.TEST_SKU_TOKEN;
    const unset = await post(TEST_SKU_ID, DUMMY_TOKEN);
    assert.equal(unset.status, 404);
    process.env.TEST_SKU_TOKEN = DUMMY_TOKEN;
    process.env.TEST_SKU_ENABLED = "0";
    const off = await post(TEST_SKU_ID, DUMMY_TOKEN);
    assert.equal(off.status, 404);
  } finally {
    restore("SHOW_PRICES", previousPrices);
    restore("CHECKOUT_OPEN", previousCheckout);
    restore("TEST_SKU_ENABLED", previousEnabled);
    restore("TEST_SKU_TOKEN", previousToken);
    restore("STRIPE_SECRET_KEY", previousStripe);
  }
});

test("the test SKU is absent from the catalog, sitemap, and feeds", async () => {
  const { getDb } = await import("./server/db");
  const { sitemapListsProduct } = await import("../app/sitemap");
  const { GET: catalog } = await import("../app/api/store/catalog/route");
  const { GET: listings } = await import("../app/api/store/listings/route");
  getDb()
    .prepare(
      `INSERT INTO accounts (id, name, email, password_hash, password_salt, created_at, role, email_verified)
       VALUES ('test-sku-seller', 'Seller', 'test-sku-seller@example.com', '00', '00', ?, 'admin', 1)`,
    )
    .run(Date.now());
  getDb()
    .prepare(
      `INSERT INTO listings (
         product_id, account_id, sku, title, description, price_cents, image,
         supplier_name, supplier_origin, ship_days_min, ship_days_max, published,
         hidden_from_shop, supplier_us_confirmed, ships_from
       ) VALUES (?, 'test-sku-seller', ?, ?, ?, ?, '/art/mock-sheet-pan-1.png', 'Example Brand', 'US', 1, 3, 1, 0, 1, 'Austin, TX')`,
    )
    .run(TEST_SKU_ID, TEST_SKU_ID, TEST_SKU_TITLE, TEST_SKU_TITLE, TEST_SKU_PRICE_CENTS);
  assert.equal(
    sitemapListsProduct({
      productId: TEST_SKU_ID,
      supplierName: "Example Brand",
      published: true,
      hiddenFromShop: false,
      title: TEST_SKU_TITLE,
      shipsFrom: "Austin, TX",
      supplierUsConfirmed: true,
      image: "/art/mock-sheet-pan-1.png",
    }),
    false,
  );
  const catalogBody = (await (await catalog()).json()) as { products: { id: string }[] };
  assert.equal(
    catalogBody.products.some((item) => item.id === TEST_SKU_ID),
    false,
  );
  const feed = (await (await listings(new Request("http://127.0.0.1/api/store/listings"))).json()) as {
    listings: { productId: string }[];
  };
  assert.equal(
    feed.listings.some((item) => item.productId === TEST_SKU_ID),
    false,
  );
  const robots = (await import("../app/robots")).default();
  const rules = Array.isArray(robots.rules) ? robots.rules : [robots.rules];
  for (const rule of rules) {
    const disallow = Array.isArray(rule?.disallow) ? rule.disallow : [];
    assert.equal(disallow.includes("/t"), true);
  }
});

test("the hidden page is a plain 404 without a matching token and has noindex without canonical or OG", async () => {
  const previousEnabled = process.env.TEST_SKU_ENABLED;
  const previousToken = process.env.TEST_SKU_TOKEN;
  process.env.TEST_SKU_ENABLED = "1";
  process.env.TEST_SKU_TOKEN = DUMMY_TOKEN;
  try {
    assert.equal(decodeTestSkuToken("%"), null);
    assert.equal(decodeTestSkuToken("%E0%A4%A"), null);
    const { malformedTestSkuPath } = await import("./test-sku");
    assert.equal(malformedTestSkuPath("/t/%E0%A4%A"), true);
    const { NextRequest } = await import("next/server");
    const { proxy } = await import("../proxy");
    const blocked = proxy(new NextRequest("http://127.0.0.1/t/%E0%A4%A"));
    assert.equal(blocked.status, 404);
    const { default: Page, generateMetadata } = await import("../app/t/[token]/page");
    let digest = "";
    try {
      await Page({ params: Promise.resolve({ token: "%" }) });
    } catch (error) {
      digest = error instanceof Error ? String((error as { digest?: string }).digest ?? error.message) : "";
    }
    assert.equal(digest.includes("404"), true);
    const meta = await generateMetadata({ params: Promise.resolve({ token: DUMMY_TOKEN }) });
    assert.equal(meta.robots && typeof meta.robots === "object" && "index" in meta.robots && meta.robots.index, false);
    assert.equal("alternates" in meta, false);
    assert.equal("openGraph" in meta, false);
    const { renderToStaticMarkup } = await import("react-dom/server");
    const html = renderToStaticMarkup(await Page({ params: Promise.resolve({ token: DUMMY_TOKEN }) }));
    assert.equal(/free/i.test(html), false);
    assert.match(html, /\$1\.00/);
    const { renderToStaticMarkup: renderCounty } = await import("react-dom/server");
    const { createElement } = await import("react");
    const { CountyField } = await import("../components/county-field");
    const hidden = renderCounty(createElement(CountyField, { postal: "32801", county: "", onCounty: () => undefined }));
    const sameRate = renderCounty(createElement(CountyField, { postal: "32073", county: "", onCounty: () => undefined }));
    const asked = renderCounty(createElement(CountyField, { postal: "32258", county: "", onCounty: () => undefined }));
    assert.equal(hidden, "");
    assert.equal(sameRate, "");
    assert.match(asked, /County/);
    assert.match(asked, /ST JOHNS|St\. Johns/);
    assert.match(asked, /role="alert"|required/);
    assert.match(html, />Buy</);
    assert.match(html, new RegExp(TEST_SKU_TITLE));
    assert.match(html, /class="product-field"/);
    assert.equal(html.includes('action="/api/store/checkout"'), false);
    assert.equal(html.includes("Opening checkout"), false);
    const pageMeta = testSkuPageMetadata();
    assert.equal(
      pageMeta.robots && typeof pageMeta.robots === "object" && "index" in pageMeta.robots && pageMeta.robots.index,
      false,
    );
    assert.equal("alternates" in pageMeta, false);
    assert.equal("openGraph" in pageMeta, false);
  } finally {
    restore("TEST_SKU_ENABLED", previousEnabled);
    restore("TEST_SKU_TOKEN", previousToken);
  }
});

test("a test SKU order is $1 with Florida tax, skips the retail minimum, and never calls the supplier", async () => {
  const previousEnabled = process.env.TEST_SKU_ENABLED;
  const previousToken = process.env.TEST_SKU_TOKEN;
  const previousOperator = process.env.STORE_OPERATOR_EMAIL;
  const previousSupplierUrl = process.env.SUPPLIER_API_URL;
  const previousSupplierKey = process.env.SUPPLIER_API_KEY;
  delete process.env.STORE_OPERATOR_EMAIL;
  process.env.SUPPLIER_API_URL = "https://supplier.example/orders";
  process.env.SUPPLIER_API_KEY = "dummy";
  const previousFetch = globalThis.fetch;
  let supplierCalls = 0;
  globalThis.fetch = (async () => {
    supplierCalls += 1;
    throw new Error("supplier called");
  }) as typeof fetch;
  try {
    assert.equal(minRetailCents() > TEST_SKU_PRICE_CENTS, true);
    assert.match(marginGuard(TEST_SKU_PRICE_CENTS, 0) ?? "", /at least/);
    const { createTestSkuPendingOrder } = await import("./server/store");
    const { getDb } = await import("./server/db");
    const { quoteFloridaSalesTax } = await import("./florida-tax");
    const created = createTestSkuPendingOrder({
      qty: 1,
      ship: {
        name: "Test Buyer",
        email: "buyer@example.com",
        line1: "100 Example Street",
        city: "Miami",
        region: "FL",
        postal: "33101",
        country: "US",
      },
    });
    if ("error" in created) throw new Error(created.error);
    assert.equal(created.order.accountId, OWN_STORE_ACCOUNT);
    assert.equal(created.order.productId, TEST_SKU_ID);
    assert.equal(created.order.sku, TEST_SKU_ID);
    assert.equal(created.order.title, TEST_SKU_TITLE);
    assert.equal(created.order.amountCents, TEST_SKU_PRICE_CENTS);
    assert.equal(created.listing.priceCents, TEST_SKU_PRICE_CENTS);
    const tax = quoteFloridaSalesTax({
      region: "FL",
      postal: "33101",
      unitCents: TEST_SKU_PRICE_CENTS,
      qty: 1,
    });
    assert.equal("error" in tax, false);
    if ("error" in tax) return;
    assert.equal(created.order.taxCents, tax.taxCents);
    const source = getDb().prepare("SELECT county_source FROM orders WHERE id = ?").get(created.order.id) as { county_source: string };
    assert.equal(source.county_source, "zip-single");
    assert.equal(tax.taxCents > 0, true);
    assert.match(created.order.supplierDetail ?? "", /XV-TEST-1/);
    const charged = orderChargeCents(created.order.amountCents, created.order.taxCents ?? 0);
    const settled = await settleCheckoutSession({
      id: "cs_test_sku",
      url: null,
      status: "complete",
      payment_status: "paid",
      customer: null,
      subscription: null,
      amount_total: charged,
      metadata: { kind: "order", order_id: created.order.id },
      payment_intent: { id: "pi_test_sku", latest_charge: { id: "ch_test_sku" } },
    });
    assert.equal("error" in settled, false);
    const paid = getDb().prepare("SELECT status, supplier_ref FROM orders WHERE id = ?").get(created.order.id) as {
      status: string;
      supplier_ref: string | null;
    };
    assert.equal(paid?.status, "test");
    assert.equal(paid?.supplier_ref, null);
    const ledger = getDb().prepare("SELECT COUNT(*) AS n FROM ledger WHERE order_id = ?").get(created.order.id) as { n: number };
    const moneyRows = getDb().prepare("SELECT COUNT(*) AS n FROM order_money WHERE order_id = ?").get(created.order.id) as { n: number };
    assert.equal(ledger.n, 0);
    assert.equal(moneyRows.n, 0);
    await applyRefund({
      chargeId: "ch_test_sku",
      paymentIntentId: "pi_test_sku",
      amountRefunded: charged,
      gross: charged,
      eventKey: "evt_test_sku_refund",
    });
    const refunded = getDb().prepare("SELECT had_refund, refunded_at FROM orders WHERE id = ?").get(created.order.id) as {
      had_refund: number;
      refunded_at: number | null;
    };
    assert.equal(refunded.had_refund, 1);
    assert.equal(typeof refunded.refunded_at, "number");
    const ledgerAfter = getDb().prepare("SELECT COUNT(*) AS n FROM ledger WHERE order_id = ?").get(created.order.id) as { n: number };
    assert.equal(ledgerAfter.n, 0);
    assert.equal(supplierCalls, 0);
  } finally {
    globalThis.fetch = previousFetch;
    restore("TEST_SKU_ENABLED", previousEnabled);
    restore("TEST_SKU_TOKEN", previousToken);
    restore("STORE_OPERATOR_EMAIL", previousOperator);
    restore("SUPPLIER_API_URL", previousSupplierUrl);
    restore("SUPPLIER_API_KEY", previousSupplierKey);
  }
});

test("the test page checkout reads JSON and a plain 429", async () => {
  const { readCheckoutReply } = await import("../components/test-sku-buy");
  const ok = readCheckoutReply(200, JSON.stringify({ url: "https://checkout.stripe.com/c/pay/cs_test_a" }));
  assert.deepEqual(ok, { url: "https://checkout.stripe.com/c/pay/cs_test_a" });
  const refused = readCheckoutReply(400, JSON.stringify({ error: "Add the postal code." }));
  assert.deepEqual(refused, { error: "Add the postal code." });
  const limited = readCheckoutReply(429, "Too many checkout tries. Wait a few minutes.");
  assert.deepEqual(limited, { error: "Too many checkout tries. Wait a few minutes." });
  const down = readCheckoutReply(502, "");
  assert.deepEqual(down, { error: "Checkout didn't open. Take a quick look at the form and try again." });
  const odd = readCheckoutReply(200, JSON.stringify({ url: "https://example.com/pay" }));
  assert.equal("error" in odd, true);
});

test("an open checkout is reused only when qty, variant, and shipping match", async () => {
  const { CHECKOUT_REUSE_MS, checkoutFingerprint, reusableCheckoutUrl } = await import("./checkout-reuse");
  const { findRecentPendingCheckout, attachStripeSession } = await import("./server/store");
  const { getDb } = await import("./server/db");
  const now = Date.now();
  const session = { url: "https://checkout.stripe.com/c/pay/cs_test_reuse", status: "open", expires_at: Math.floor(now / 1000) + 600 };
  const fresh = { status: "pending", createdAt: now - 60_000, stripeSessionId: "cs_test_reuse" };
  assert.equal(reusableCheckoutUrl(fresh, session, now), session.url);
  assert.equal(reusableCheckoutUrl({ ...fresh, createdAt: now - CHECKOUT_REUSE_MS - 1 }, session, now), null);
  assert.equal(reusableCheckoutUrl(fresh, { ...session, status: "complete" }, now), null);
  assert.equal(reusableCheckoutUrl(fresh, { ...session, expires_at: Math.floor(now / 1000) - 1 }, now), null);
  const same = checkoutFingerprint({
    qty: 1,
    variantId: null,
    name: "A",
    line1: "100 Example Street",
    city: "Miami",
    region: "FL",
    postal: "33101",
    country: "US",
  });
  const otherQty = checkoutFingerprint({
    qty: 2,
    variantId: null,
    name: "A",
    line1: "100 Example Street",
    city: "Miami",
    region: "FL",
    postal: "33101",
    country: "US",
  });
  const id = "order-reuse-test";
  getDb()
    .prepare(
      `INSERT INTO orders (
         id, number, product_id, account_id, customer_name, email, qty, amount_cents,
         ship_line1, ship_city, ship_region, ship_postal, ship_country, status, created_at, checkout_fingerprint
       ) VALUES (?, 'XV-REUSE', ?, 'acct', 'A', 'buyer@example.com', 1, 100, '100 Example Street', 'Miami', 'FL', '33101', 'US', 'pending', ?, ?)`,
    )
    .run(id, TEST_SKU_ID, now - 60_000, same);
  assert.equal(findRecentPendingCheckout("buyer@example.com", TEST_SKU_ID, same, now), null);
  attachStripeSession(id, "cs_test_reuse");
  const found = findRecentPendingCheckout("buyer@example.com", TEST_SKU_ID, same, now);
  assert.equal(found?.stripeSessionId, "cs_test_reuse");
  assert.equal(findRecentPendingCheckout("buyer@example.com", TEST_SKU_ID, otherQty, now), null);
  assert.equal(findRecentPendingCheckout("other@example.com", TEST_SKU_ID, same, now), null);
});

test("checkout reuses the same session and opens a new one when the order changes", async () => {
  const previousEnabled = process.env.TEST_SKU_ENABLED;
  const previousToken = process.env.TEST_SKU_TOKEN;
  const previousKey = process.env.STRIPE_SECRET_KEY;
  const previousPrices = process.env.SHOW_PRICES;
  const previousCheckout = process.env.CHECKOUT_OPEN;
  process.env.TEST_SKU_ENABLED = "1";
  process.env.TEST_SKU_TOKEN = "reuse-token-value-long-enough";
  process.env.STRIPE_SECRET_KEY = "sk_test_checkout_reuse";
  process.env.SHOW_PRICES = "1";
  process.env.CHECKOUT_OPEN = "1";
  const { setStripeFetch } = await import("./server/stripe");
  const { POST } = await import("../app/api/store/checkout/route");
  let created = 0;
  const expiredIds = new Set<string>();
  setStripeFetch(async (input, init) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    if (method === "POST" && url.includes("/v1/checkout/sessions")) {
      created += 1;
      const id = `cs_test_reuse_${created}`;
      return new Response(JSON.stringify({ id, url: `https://checkout.stripe.com/c/pay/${id}`, status: "open" }), { status: 200 });
    }
    if (url.includes("/v1/checkout/sessions/")) {
      const id = decodeURIComponent(url.split("/v1/checkout/sessions/")[1]?.split("?")[0] ?? "");
      const open = !expiredIds.has(id);
      return new Response(
        JSON.stringify({
          id,
          url: `https://checkout.stripe.com/c/pay/${id}`,
          status: open ? "open" : "expired",
          expires_at: Math.floor(Date.now() / 1000) + (open ? 600 : -10),
        }),
        { status: 200 },
      );
    }
    return new Response("{}", { status: 404 });
  });
  const ship = {
    name: "Test Buyer",
    email: "reuse-buyer@example.com",
    line1: "100 Example Street",
    city: "Miami",
    region: "FL",
    postal: "33101",
    country: "US",
  };
  const post = (extra: Record<string, unknown>) =>
    POST(
      new Request("http://localhost/api/store/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ productId: TEST_SKU_ID, token: "reuse-token-value-long-enough", qty: 1, ...ship, ...extra }),
      }),
    );
  try {
    const first = await post({});
    assert.equal(first.status, 200);
    const firstUrl = ((await first.json()) as { url: string }).url;
    const again = await post({});
    assert.equal(again.status, 200);
    assert.equal(((await again.json()) as { url: string }).url, firstUrl);
    assert.equal(created, 1);
    const moved = await post({ line1: "200 Other Street" });
    assert.equal(moved.status, 200);
    const movedUrl = ((await moved.json()) as { url: string }).url;
    assert.notEqual(movedUrl, firstUrl);
    const otherEmail = await post({ email: "other-buyer@example.com" });
    assert.equal(otherEmail.status, 200);
    assert.notEqual(((await otherEmail.json()) as { url: string }).url, movedUrl);
    assert.equal(created, 3);
    expiredIds.add("cs_test_reuse_3");
    const afterExpiry = await post({ email: "other-buyer@example.com" });
    assert.equal(afterExpiry.status, 200);
    assert.notEqual(((await afterExpiry.json()) as { url: string }).url, movedUrl);
    assert.equal(created, 4);
    const qty = await post({ qty: 2, email: "qty-buyer@example.com" });
    assert.notEqual(qty.status, 200);
    assert.equal(created, 4);
    const { getDb } = await import("./server/db");
    getDb()
      .prepare(
        `INSERT INTO listings (
           product_id, account_id, sku, title, description, price_cents, image,
           supplier_name, supplier_origin, ship_days_min, ship_days_max, published,
           hidden_from_shop, supplier_us_confirmed, ships_from, supplier_account_id, supplier_cost_cents
         ) VALUES ('reuse-pan', 'xvaisle-own-store', 'REUSE-PAN', 'Reuse pan', 'A pan for checkout reuse', 2000, '/pan.webp', 'Example', 'US', 1, 3, 1, 0, 1, 'Austin, TX', 'xvaisle-own-store', 0)`,
      )
      .run();
    const pan = (extra: Record<string, unknown>) =>
      POST(
        new Request("http://localhost/api/store/checkout", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ productId: "reuse-pan", qty: 1, ...ship, email: "pan-buyer@example.com", ...extra }),
        }),
      );
    const one = await pan({});
    const oneText = await one.text();
    assert.equal(one.status, 200, oneText);
    const oneUrl = (JSON.parse(oneText) as { url: string }).url;
    const two = await pan({ qty: 2 });
    const twoText = await two.text();
    assert.equal(two.status, 200, twoText);
    const twoUrl = (JSON.parse(twoText) as { url: string }).url;
    assert.notEqual(twoUrl, oneUrl);
    const samePan = await pan({ qty: 2 });
    const sameText = await samePan.text();
    assert.equal(samePan.status, 200, sameText);
    assert.equal((JSON.parse(sameText) as { url: string }).url, twoUrl);
  } finally {
    setStripeFetch(null);
    if (previousEnabled === undefined) delete process.env.TEST_SKU_ENABLED;
    else process.env.TEST_SKU_ENABLED = previousEnabled;
    if (previousToken === undefined) delete process.env.TEST_SKU_TOKEN;
    else process.env.TEST_SKU_TOKEN = previousToken;
    if (previousKey === undefined) delete process.env.STRIPE_SECRET_KEY;
    else process.env.STRIPE_SECRET_KEY = previousKey;
    if (previousPrices === undefined) delete process.env.SHOW_PRICES;
    else process.env.SHOW_PRICES = previousPrices;
    if (previousCheckout === undefined) delete process.env.CHECKOUT_OPEN;
    else process.env.CHECKOUT_OPEN = previousCheckout;
  }
});

test("an expired checkout leaves pending orders expired and does not touch a paid order", async () => {
  const { getDb } = await import("./server/db");
  const { acceptStripeEvent } = await import("./server/stripe-events");
  const { checkoutFingerprint } = await import("./checkout-reuse");
  const { EXPIRED_CHECKOUT_STATUS, findRecentPendingCheckout } = await import("./server/store");
  const now = Date.now();
  const fingerprint = checkoutFingerprint({
    qty: 1,
    variantId: null,
    name: "A",
    line1: "100 Example Street",
    city: "Miami",
    region: "FL",
    postal: "33101",
    country: "US",
  });
  getDb()
    .prepare(
      `INSERT INTO orders (
         id, number, product_id, account_id, customer_name, email, qty, amount_cents,
         ship_line1, ship_city, ship_region, ship_postal, ship_country, status, created_at,
         stripe_session_id, checkout_fingerprint
       ) VALUES
         ('ord-expire', 'XV-EXP', ?, 'acct', 'A', 'expire@example.com', 1, 100, '100 Example Street', 'Miami', 'FL', '33101', 'US', 'pending', ?, 'cs_expire', ?),
         ('ord-paid', 'XV-PAID', ?, 'acct', 'A', 'expire@example.com', 1, 100, '100 Example Street', 'Miami', 'FL', '33101', 'US', 'paid', ?, 'cs_paid', ?)`,
    )
    .run(TEST_SKU_ID, now, fingerprint, TEST_SKU_ID, now, fingerprint);
  const secret = "whsec_test_expire";
  const send = async (id: string, orderId: string) => {
    const raw = JSON.stringify({
      id,
      type: "checkout.session.expired",
      data: { object: { id: "cs_expire", metadata: { order_id: orderId } } },
    });
    const stamp = Math.floor(Date.now() / 1000);
    const signature = createHmac("sha256", secret).update(`${stamp}.${raw}`).digest("hex");
    return acceptStripeEvent(raw, `t=${stamp},v1=${signature}`, secret);
  };
  const first = await send("evt_expire_once", "ord-expire");
  assert.equal(first.status, 200);
  const pending = getDb().prepare("SELECT status FROM orders WHERE id = 'ord-expire'").get() as { status: string };
  assert.equal(pending.status, EXPIRED_CHECKOUT_STATUS);
  assert.equal(findRecentPendingCheckout("expire@example.com", TEST_SKU_ID, fingerprint, now), null);
  const paid = await send("evt_expire_paid", "ord-paid");
  assert.equal(paid.status, 200);
  const paidRow = getDb().prepare("SELECT status FROM orders WHERE id = 'ord-paid'").get() as { status: string };
  assert.equal(paidRow.status, "paid");
  const replay = await send("evt_expire_once", "ord-expire");
  assert.equal(replay.status, 200);
  assert.equal((replay.body as { duplicate?: boolean }).duplicate, true);
  const again = getDb().prepare("SELECT status FROM orders WHERE id = 'ord-expire'").get() as { status: string };
  assert.equal(again.status, EXPIRED_CHECKOUT_STATUS);
});
