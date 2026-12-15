import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ProductBuy } from "../components/product-buy";
import { TeakCheckout } from "../components/teak-checkout";
import { TestSkuBuy } from "../components/test-sku-buy";

const listing = {
  productId: "county-pan",
  sku: "county-pan",
  title: "County pan",
  description: "A pan.",
  priceCents: 35400,
  image: "/art/mock-sheet-pan-1.png",
  supplierName: "Example Brand",
  supplierOrigin: "US",
  shipDaysMin: 1,
  shipDaysMax: 3,
  supplierUsConfirmed: true,
  shipsFrom: "Austin, TX",
};

function productHtml(postal: string) {
  return renderToStaticMarkup(
    createElement(ProductBuy, {
      listing,
      returnNote: "Returns",
      shareHref: "https://xvaisle.com/shop/county-pan",
      showPrices: true,
      checkoutRefused: false,
      detailsReady: true,
      initialPostal: postal,
    }),
  );
}

function teakHtml(postal: string) {
  return renderToStaticMarkup(
    createElement(TeakCheckout, {
      productId: "KC-033",
      closed: false,
      closedLine: "",
      supportEmail: "help@example.com",
      canOrder: true,
      detailsReady: true,
      initialPostal: postal,
    }),
  );
}

test("the shop and teak forms ask for a county only on a differing-rate ZIP", () => {
  const productSplit = productHtml("32258");
  const productSingle = productHtml("32801");
  const teakSplit = teakHtml("32258");
  const teakSingle = teakHtml("32801");
  const testSku = renderToStaticMarkup(createElement(TestSkuBuy, { token: "tok", initialPostal: "32258" }));
  const testSkuSingle = renderToStaticMarkup(createElement(TestSkuBuy, { token: "tok", initialPostal: "32801" }));
  for (const html of [productSplit, teakSplit, testSku]) {
    assert.match(html, />County</);
    assert.match(html, /St\. Johns/);
    assert.match(html, /Duval/);
  }
  assert.equal(productSingle.includes(">County<"), false);
  assert.equal(teakSingle.includes(">County<"), false);
  assert.equal(testSkuSingle.includes(">County<"), false);
});

test("checkout rejects a county outside the ZIP and opens a session when the county belongs", async () => {
  const previousKey = process.env.STRIPE_SECRET_KEY;
  const previousOpen = process.env.CHECKOUT_OPEN;
  const previousPrices = process.env.SHOW_PRICES;
  process.env.STRIPE_SECRET_KEY = "sk_test_county";
  process.env.CHECKOUT_OPEN = "1";
  process.env.SHOW_PRICES = "1";
  const stamp = Date.now();
  const productId = `county-pan-${stamp}`;
  const sellerId = `county-seller-${stamp}`;
  const { getDb } = await import("./server/db");
  const { setStripeFetch } = await import("./server/stripe");
  const { POST } = await import("../app/api/store/checkout/route");
  getDb()
    .prepare(
      `INSERT INTO accounts (id, name, email, password_hash, password_salt, created_at, role, email_verified)
       VALUES (?, 'Seller', ?, '00', '00', ?, 'seller', 1)`,
    )
    .run(sellerId, `county-seller-${stamp}@example.com`, stamp);
  getDb()
    .prepare(
      `INSERT INTO listings (
         product_id, account_id, sku, title, description, price_cents, image,
         supplier_name, supplier_origin, ship_days_min, ship_days_max, published,
         hidden_from_shop, supplier_us_confirmed, ships_from, supplier_account_id
       ) VALUES (?, ?, ?, 'County pan', 'A pan.', 35400, '/art/mock-sheet-pan-1.png', 'Example Brand', 'US', 1, 3, 1, 0, 1, 'Austin, TX', ?)`,
    )
    .run(productId, sellerId, productId, sellerId);
  let sessions = 0;
  setStripeFetch(async (url) => {
    if (String(url).includes("/v1/checkout/sessions")) {
      sessions += 1;
      return Response.json({ id: `cs_test_county_${stamp}`, url: `https://checkout.stripe.com/c/pay/cs_test_county_${stamp}` });
    }
    return Response.json({ id: "cs_test_county" });
  });
  const ship = {
    productId,
    qty: 1,
    name: "A Buyer",
    email: "county-buyer@example.com",
    line1: "100 Example Street",
    city: "Jacksonville",
    region: "FL",
    country: "US",
  };
  try {
    const missing = await POST(
      new Request("http://127.0.0.1/api/store/checkout", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.40" },
        body: JSON.stringify({ ...ship, postal: "32258" }),
      }),
    );
    assert.equal(missing.status, 400);
    assert.equal(((await missing.json()) as { error: string }).error, "Add the county.");
    const wrong = await POST(
      new Request("http://127.0.0.1/api/store/checkout", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.41" },
        body: JSON.stringify({ ...ship, postal: "32258", county: "ORANGE" }),
      }),
    );
    assert.equal(wrong.status, 400);
    assert.equal(((await wrong.json()) as { error: string }).error, "That county doesn't match this ZIP.");
    assert.equal(sessions, 0);
    const ok = await POST(
      new Request("http://127.0.0.1/api/store/checkout", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.42" },
        body: JSON.stringify({ ...ship, postal: "32258", county: "ST JOHNS" }),
      }),
    );
    const body = (await ok.json()) as { url?: string; error?: string };
    assert.equal(ok.status, 200, body.error);
    assert.equal(body.url, `https://checkout.stripe.com/c/pay/cs_test_county_${stamp}`);
    assert.equal(sessions, 1);
  } finally {
    setStripeFetch(null);
    if (previousKey === undefined) delete process.env.STRIPE_SECRET_KEY;
    else process.env.STRIPE_SECRET_KEY = previousKey;
    if (previousOpen === undefined) delete process.env.CHECKOUT_OPEN;
    else process.env.CHECKOUT_OPEN = previousOpen;
    if (previousPrices === undefined) delete process.env.SHOW_PRICES;
    else process.env.SHOW_PRICES = previousPrices;
  }
});
