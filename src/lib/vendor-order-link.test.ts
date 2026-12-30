import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { COMPANY_EMAIL } from "./company";
import { orderChargeCents } from "./order-total";
import { renderAutoOrderMail, renderTeamOrderSheet } from "./vendor-order-mail";
import { DEFAULT_VENDOR_ROUTES, setVendorRoutesForTest, teamOrderSubject, type VendorRoute } from "./vendor-routing";
import { VENDOR_ORDER_LINK_TTL_MS, vendorOrderLinkUrl } from "./vendor-order-link";

process.env.DATABASE_PATH = join(mkdtempSync(join(tmpdir(), "xvaisle-vendor-link-")), "store.sqlite");
process.env.APP_URL = "http://127.0.0.1:4317";
process.env.PUBLIC_SITE_URL = "https://xvaisle.com";

const SHIP = {
  name: "Ada Buyer",
  email: "ada@example.com",
  line1: "1 Example Street",
  city: "Atlanta",
  region: "GA",
  postal: "30303",
  country: "United States",
};

function andersonAuto(email: string): VendorRoute {
  const base = DEFAULT_VENDOR_ROUTES.find((route) => route.id === "anderson-teak");
  if (!base) throw new Error("Anderson Teak route missing");
  return { ...base, mode: "auto_supplier", supplierOrderEmail: email, supplierCc: [] };
}

async function paidSku(productId: string, extra?: { personalization?: string; rush?: boolean }) {
  const { createPendingOrder, getOrder } = await import("./server/store");
  const { settleCheckoutSession } = await import("./server/ledger");
  const pending = createPendingOrder({
    productId,
    qty: 1,
    ship: SHIP,
    personalization: extra?.personalization,
    rush: extra?.rush,
    rushCents: extra?.rush ? 2599 : 0,
  });
  assert.ok(!("error" in pending), "error" in pending ? pending.error : "");
  if ("error" in pending) throw new Error(pending.error);
  const charge = orderChargeCents(pending.order.amountCents, pending.order.taxCents, pending.order.rushCents);
  const settled = await settleCheckoutSession({
    id: `cs_${pending.order.id}`,
    url: null,
    status: "complete",
    payment_status: "paid",
    customer: null,
    subscription: null,
    amount_total: charge,
    metadata: { kind: "order", order_id: pending.order.id },
    payment_intent: { id: `pi_${pending.order.id}`, latest_charge: { id: `ch_${pending.order.id}` } },
  });
  assert.equal("error" in settled, false, "error" in settled ? settled.error : "");
  const order = getOrder(pending.order.id);
  assert.ok(order);
  return order!;
}

test("vendor order links are 256-bit, hashed, scoped, and expire in 45 days", async () => {
  const { getDb } = await import("./server/db");
  const { issueVendorOrderLink, viewVendorOrderLink } = await import("./server/vendor-order-link");
  const { setMailDelivery, startMailCapture, stopMailCapture } = await import("./server/mail");
  setMailDelivery(async () => undefined);
  startMailCapture();
  const cake = await paidSku("EL-HC-CAKE", { personalization: "Sam 5" });
  const teak = await paidSku("KC-033");
  stopMailCapture();
  const token = issueVendorOrderLink(cake.id, "elaverix");
  assert.equal(token.length, 64);
  const stored = getDb()
    .prepare("SELECT token_hash, order_id, vendor_id, expires_at, created_at FROM order_vendor_links WHERE order_id = ? AND vendor_id = ?")
    .all(cake.id, "elaverix") as { token_hash: string; order_id: string; vendor_id: string; expires_at: number; created_at: number }[];
  assert.equal(stored.some((row) => row.token_hash === token), false);
  assert.equal(stored.every((row) => row.token_hash.length === 64), true);
  const view = viewVendorOrderLink(token);
  assert.equal(view?.orderNumber, cake.number);
  assert.equal(viewVendorOrderLink(token.slice(0, 63) + (token.endsWith("a") ? "b" : "a")), null);
  const other = issueVendorOrderLink(teak.id, "anderson-teak");
  assert.equal(viewVendorOrderLink(other)?.orderNumber, teak.number);
  assert.notEqual(viewVendorOrderLink(other)?.orderNumber, cake.number);
  const row = stored.find((item) => item.expires_at - item.created_at === VENDOR_ORDER_LINK_TTL_MS);
  assert.ok(row);
  getDb().prepare("UPDATE order_vendor_links SET expires_at = ? WHERE token_hash = ?").run(Date.now() - 1, stored[0]?.token_hash);
  const expiredToken = issueVendorOrderLink(cake.id, "elaverix", Date.now() - VENDOR_ORDER_LINK_TTL_MS - 1000);
  assert.equal(viewVendorOrderLink(expiredToken), null);
  assert.equal(viewVendorOrderLink("not-a-token"), null);
  assert.equal(VENDOR_ORDER_LINK_TTL_MS, 45 * 24 * 60 * 60 * 1000);
});

test("GET lookup changes nothing and invalid links share one response", async () => {
  const { getDb } = await import("./server/db");
  const { viewVendorOrderLink, confirmVendorOrderLink } = await import("./server/vendor-order-link");
  const { setMailDelivery, startMailCapture, stopMailCapture } = await import("./server/mail");
  const { GET, POST } = await import("../app/api/vendor/order/route");
  setMailDelivery(async () => undefined);
  startMailCapture();
  const cake = await paidSku("EL-HC-CAKE", { personalization: "Sam 5" });
  stopMailCapture();
  const { issueVendorOrderLink } = await import("./server/vendor-order-link");
  const token = issueVendorOrderLink(cake.id, "elaverix");
  const before = getDb().prepare("SELECT status, shipped_at, tracking_number FROM orders WHERE id = ?").get(cake.id);
  const confirms = getDb().prepare("SELECT COUNT(*) AS n FROM order_vendor_confirm").get() as { n: number };
  assert.ok(viewVendorOrderLink(token));
  const after = getDb().prepare("SELECT status, shipped_at, tracking_number FROM orders WHERE id = ?").get(cake.id);
  const confirmsAfter = getDb().prepare("SELECT COUNT(*) AS n FROM order_vendor_confirm").get() as { n: number };
  assert.deepEqual(after, before);
  assert.equal(confirmsAfter.n, confirms.n);
  const get = GET();
  assert.equal(get.status, 405);
  const bad = await POST(
    new Request("http://127.0.0.1:4317/api/vendor/order", {
      method: "POST",
      headers: { origin: "http://127.0.0.1:4317", "content-type": "application/json" },
      body: JSON.stringify({ token: "00".repeat(32), action: "confirm" }),
    }),
  );
  const expired = await POST(
    new Request("http://127.0.0.1:4317/api/vendor/order", {
      method: "POST",
      headers: { origin: "http://127.0.0.1:4317", "content-type": "application/json" },
      body: JSON.stringify({ token: "11".repeat(32), action: "confirm" }),
    }),
  );
  assert.equal(bad.status, 404);
  assert.equal(expired.status, 404);
  assert.deepEqual(await bad.json(), await expired.json());
  const confirmed = confirmVendorOrderLink(token);
  assert.equal(confirmed.ok, true);
  const again = confirmVendorOrderLink(token);
  assert.equal(again.ok, true);
  const rows = getDb()
    .prepare("SELECT confirmed_at FROM order_vendor_confirm WHERE order_id = ? AND vendor_id = ?")
    .all(cake.id, "elaverix") as { confirmed_at: number }[];
  assert.equal(rows.length, 1);
  const { getOrder } = await import("./server/store");
  assert.equal(getOrder(cake.id)?.status, "needs_placing");
});

test("tracking from the link is exactly once under concurrency and refuses closed states", async () => {
  const { getDb } = await import("./server/db");
  const { issueVendorOrderLink, trackVendorOrderLink } = await import("./server/vendor-order-link");
  const { setMailDelivery, startMailCapture, stopMailCapture } = await import("./server/mail");
  const { getOrder, markShipped } = await import("./server/store");
  setMailDelivery(async () => undefined);
  startMailCapture();
  const cake = await paidSku("EL-HC-CAKE", { personalization: "Sam 5" });
  stopMailCapture();
  const token = issueVendorOrderLink(cake.id, "elaverix");
  const captured = startMailCapture();
  const results = await Promise.all([
    trackVendorOrderLink(token, "UPS", "1Z999AA10123456784"),
    trackVendorOrderLink(token, "UPS", "1Z999AA10123456784"),
    trackVendorOrderLink(token, "USPS", "9400111899223344556677"),
  ]);
  const wins = results.filter((result) => result.ok);
  assert.equal(wins.length, 1);
  assert.equal(getOrder(cake.id)?.status, "shipped");
  const shippedMail = captured.filter((message) => message.subject.includes("on its way"));
  assert.equal(shippedMail.length, 1);
  stopMailCapture();

  async function refused(status: string, extra?: string) {
    startMailCapture();
    const order = await paidSku("EL-HC-CAKE", { personalization: "Sam 5" });
    stopMailCapture();
    const link = issueVendorOrderLink(order.id, "elaverix");
    getDb().prepare(`UPDATE orders SET status = ? ${extra ?? ""} WHERE id = ?`).run(status, order.id);
    const result = await trackVendorOrderLink(link, "UPS", "1Z999AA10123456784");
    assert.equal(result.ok, false);
    assert.notEqual(getOrder(order.id)?.status, "shipped");
  }
  await refused("refunded");
  await refused("cancelled");
  await refused("delivered", ", delivered_at = 1");
  await refused("test");
  startMailCapture();
  const shipped = await paidSku("EL-HC-CAKE", { personalization: "Sam 5" });
  stopMailCapture();
  markShipped(shipped.id, "UPS", "1Z999AA10123456784", { byAdmin: true });
  const shippedLink = issueVendorOrderLink(shipped.id, "elaverix");
  const again = await trackVendorOrderLink(shippedLink, "UPS", "1Z999AA10123456785");
  assert.equal(again.ok, false);
  const admin = markShipped(shipped.id, "UPS", "1Z999AA10123456786", { byAdmin: true });
  assert.equal("error" in admin, false);
});

test("maker and team mail carry the link, auto_supplier mail does not", async () => {
  const previousKey = process.env.STRIPE_SECRET_KEY;
  process.env.STRIPE_SECRET_KEY = "sk_test_vendor_link";
  const { setMailDelivery, startMailCapture, stopMailCapture } = await import("./server/mail");
  const { getDb } = await import("./server/db");
  setMailDelivery(async () => undefined);
  try {
    const cakeMail = startMailCapture();
    const cake = await paidSku("EL-HC-CAKE", { personalization: "Sam 5" });
    const maker = cakeMail.find((message) => message.subject.includes(`New XV-AIsle order ${cake.number}`));
    assert.ok(maker);
    assert.match(
      maker?.text ?? "",
      /Please use this link to confirm you received this order and that you can make it by .+\. When it ships, use the same link to add the carrier and tracking number so we can email the shopper\./,
    );
    assert.equal((maker?.text ?? "").includes("Could you reply to confirm"), false);
    assert.match(maker?.text ?? "", /http:\/\/127\.0\.0\.1:4317\/vendor\/order\?token=[a-f0-9]{64}/);
    assert.match(maker?.html ?? "", /Open order link/);
    assert.equal((maker?.text ?? "").includes("ada@example.com"), false);
    stopMailCapture();

    const teakMail = startMailCapture();
    const teak = await paidSku("KC-033");
    const sheet = teakMail.find((message) => message.subject === `[TEST] ${teamOrderSubject(teak.number, "Anderson Teak")}`);
    assert.ok(sheet?.text.includes("\nEND\n"));
    const end = sheet?.text.indexOf("\nEND\n") ?? -1;
    const linkAt = sheet?.text.indexOf("Order link:") ?? -1;
    assert.equal(linkAt > end, true);
    assert.equal(sheet?.subject.includes("Order link"), false);
    stopMailCapture();

    setVendorRoutesForTest(DEFAULT_VENDOR_ROUTES.map((route) => (route.id === "anderson-teak" ? andersonAuto("orders@supplier.example") : route)));
    process.env.STRIPE_SECRET_KEY = "sk_live_vendor_link";
    process.env.STRIPE_ALLOW_LIVE = "1";
    getDb().prepare("UPDATE listings SET supplier_cost_cents = 20000, supplier_shipping_cents = 500 WHERE product_id = ?").run("KC-033");
    const supplierMail = startMailCapture();
    const live = await paidSku("KC-033");
    const supplier = supplierMail.find((message) => message.to === "orders@supplier.example");
    const copy = supplierMail.find((message) => message.subject.includes("[XV-AIsle ORDER SENT]"));
    assert.ok(supplier);
    assert.equal((supplier?.text ?? "").includes("/vendor/order"), false);
    assert.equal((copy?.text ?? "").includes("/vendor/order"), false);
    assert.equal(live.number.length > 0, true);
    stopMailCapture();
  } finally {
    setVendorRoutesForTest(null);
    if (previousKey === undefined) delete process.env.STRIPE_SECRET_KEY;
    else process.env.STRIPE_SECRET_KEY = previousKey;
    delete process.env.STRIPE_ALLOW_LIVE;
  }
});

test("a retry keeps an earlier vendor link working", async () => {
  const { issueVendorOrderLink, viewVendorOrderLink, vendorLinkCount } = await import("./server/vendor-order-link");
  const { setMailDelivery, startMailCapture, stopMailCapture } = await import("./server/mail");
  setMailDelivery(async () => undefined);
  startMailCapture();
  const cake = await paidSku("EL-HC-CAKE", { personalization: "Sam 5" });
  stopMailCapture();
  const first = issueVendorOrderLink(cake.id, "elaverix");
  const second = issueVendorOrderLink(cake.id, "elaverix");
  assert.notEqual(first, second);
  assert.ok(viewVendorOrderLink(first));
  assert.ok(viewVendorOrderLink(second));
  assert.equal(vendorLinkCount(cake.id, "elaverix") >= 2, true);
  assert.equal(vendorOrderLinkUrl(first).startsWith("http://127.0.0.1:4317/vendor/order?token="), true);
});

test("maker confirm reminder skips a confirmed order and rush copy stays on the page data", async () => {
  const { issueVendorOrderLink, confirmVendorOrderLink, viewVendorOrderLink } = await import("./server/vendor-order-link");
  const { remindUnplacedOrders } = await import("./server/order-routing");
  const { setMailDelivery, startMailCapture, stopMailCapture } = await import("./server/mail");
  const { getDb } = await import("./server/db");
  process.env.ORDER_ALERT_EMAIL = "ops@example.test";
  setMailDelivery(async () => undefined);
  startMailCapture();
  const cake = await paidSku("EL-HC-CAKE", { personalization: "Sam 5", rush: true });
  stopMailCapture();
  const token = issueVendorOrderLink(cake.id, "elaverix");
  const view = viewVendorOrderLink(token);
  assert.equal(view?.rush, true);
  const { makerShipByStamp } = await import("./vendor-order-mail");
  const { formatISODate } = await import("./business-days");
  const { getOrder } = await import("./server/store");
  const stored = getOrder(cake.id);
  assert.ok(stored?.paidAt);
  assert.equal(view?.shipBy, formatISODate(makerShipByStamp(stored.paidAt, 7, undefined, true)));
  confirmVendorOrderLink(token);
  getDb().prepare("UPDATE orders SET paid_at = ? WHERE id = ?").run(Date.now() - 25 * 60 * 60 * 1000, cake.id);
  const captured = startMailCapture();
  await remindUnplacedOrders();
  assert.equal(captured.some((message) => message.subject.includes("still needs placing") && message.text.includes(cake.number)), false);
  stopMailCapture();
});

test("render helpers keep subjects and the V1 block unchanged", () => {
  const maker = DEFAULT_VENDOR_ROUTES.find((route) => route.id === "elaverix");
  const team = DEFAULT_VENDOR_ROUTES.find((route) => route.id === "anderson-teak");
  assert.ok(maker && team);
  if (!maker || !team) return;
  const order = {
    number: "XV-2048",
    paidAt: Date.UTC(2026, 11, 29, 17),
    shipToName: "Jordan Hale",
    shipToLine1: "18 Sample Lane",
    shipToLine2: "",
    shipToCity: "Sampleville",
    shipToState: "FL",
    shipToPostal: "32000",
    shipToCountry: "United States",
    rush: false,
    lines: [
      {
        sku: "EL-HC-CAKE",
        title: "Happy Camper 3D Cake Topper",
        qty: 1,
        personalization: "Sam 5",
        rush: false,
        shipDaysMax: 7,
        supplierCostUnitCents: null,
      },
    ],
  };
  const mail = renderAutoOrderMail({
    vendor: maker,
    order,
    orderLink: "https://xvaisle.com/vendor/order?token=abc",
  });
  assert.equal(mail.subject, "New XV-AIsle order XV-2048: Happy Camper 3D Cake Topper");
  const sheet = renderTeamOrderSheet({
    vendor: team,
    order: { ...order, lines: [{ ...order.lines[0]!, sku: "KC-033", title: "Kuta chair" }] },
    orderLink: "https://xvaisle.com/vendor/order?token=abc",
  });
  assert.equal(sheet.subject, teamOrderSubject("XV-2048", "Anderson Teak"));
  assert.equal(sheet.text.startsWith("XVAISLE_ORDER_V1\n"), true);
  assert.equal(sheet.text.includes("\nEND\n"), true);
  const supplier = renderTeamOrderSheet({
    vendor: team,
    order: { ...order, lines: [{ ...order.lines[0]!, sku: "KC-033", title: "Kuta chair" }] },
    audience: "supplier",
    orderLink: "https://xvaisle.com/vendor/order?token=abc",
  });
  assert.equal(supplier.text.includes("/vendor/order"), false);
  assert.equal(COMPANY_EMAIL.length > 0, true);
});

test("form posts redirect with a fixed error code and tracking spaces are stripped", async () => {
  const { issueVendorOrderLink, viewVendorOrderLink } = await import("./server/vendor-order-link");
  const { POST } = await import("../app/api/vendor/order/route");
  const { getOrder } = await import("./server/store");
  const { setMailDelivery, startMailCapture, stopMailCapture } = await import("./server/mail");
  setMailDelivery(async () => undefined);
  startMailCapture();
  const cake = await paidSku("EL-HC-CAKE", { personalization: "Sam 5" });
  stopMailCapture();
  const token = issueVendorOrderLink(cake.id, "elaverix");
  const origin = { origin: "http://127.0.0.1:4317" };
  const badTrack = await POST(
    new Request("http://127.0.0.1:4317/api/vendor/order", {
      method: "POST",
      headers: { ...origin, "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token, action: "track", carrier: "USPS", tracking: "no" }),
      redirect: "manual",
    }),
  );
  assert.equal(badTrack.status, 303);
  assert.match(badTrack.headers.get("location") ?? "", /error=tracking/);
  assert.equal((badTrack.headers.get("location") ?? "").includes("Add a tracking"), false);

  const nullOrigin = await POST(
    new Request("http://127.0.0.1:4317/api/vendor/order", {
      method: "POST",
      headers: { origin: "null", "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token, action: "confirm" }),
    }),
  );
  assert.equal(nullOrigin.status, 403);

  const spaced = await POST(
    new Request("http://127.0.0.1:4317/api/vendor/order", {
      method: "POST",
      headers: { ...origin, "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        token,
        action: "track",
        carrier: "USPS",
        tracking: "9400 1118 9922 3344 5566 77",
      }),
      redirect: "manual",
    }),
  );
  assert.equal(spaced.status, 303);
  assert.equal((spaced.headers.get("location") ?? "").includes("error="), false);
  assert.equal(getOrder(cake.id)?.trackingNumber, "9400111899223344556677");
  assert.equal(viewVendorOrderLink(token)?.shipped, true);

  startMailCapture();
  const other = await paidSku("EL-HC-CAKE", { personalization: "Sam 5" });
  stopMailCapture();
  const otherToken = issueVendorOrderLink(other.id, "elaverix");
  const control = await POST(
    new Request("http://127.0.0.1:4317/api/vendor/order", {
      method: "POST",
      headers: { ...origin, "content-type": "application/json" },
      body: JSON.stringify({ token: otherToken, action: "track", carrier: "UP\nS", tracking: "1Z999AA10123456784" }),
    }),
  );
  assert.equal(control.status, 400);
  assert.equal(getOrder(other.id)?.status, "needs_placing");

  const nonString = await POST(
    new Request("http://127.0.0.1:4317/api/vendor/order", {
      method: "POST",
      headers: { ...origin, "content-type": "application/json" },
      body: JSON.stringify({ token: 12, action: "confirm", carrier: ["UPS"], tracking: { n: 1 } }),
    }),
  );
  assert.equal(nonString.status, 404);
});

test("team links cannot confirm and only maker confirmations skip the reminder", async () => {
  const { issueVendorOrderLink, confirmVendorOrderLink, viewVendorOrderLink } = await import("./server/vendor-order-link");
  const { remindUnplacedOrders } = await import("./server/order-routing");
  const { setMailDelivery, startMailCapture, stopMailCapture } = await import("./server/mail");
  const { getDb } = await import("./server/db");
  process.env.ORDER_ALERT_EMAIL = "ops@example.test";
  setMailDelivery(async () => undefined);
  startMailCapture();
  const teak = await paidSku("KC-033");
  stopMailCapture();
  const teamToken = issueVendorOrderLink(teak.id, "anderson-teak", Date.now(), "team");
  const teamView = viewVendorOrderLink(teamToken);
  assert.equal(teamView?.audience, "team");
  assert.equal(teamView?.canConfirm, false);
  assert.equal(teamView?.canTrack, true);
  const refused = confirmVendorOrderLink(teamToken);
  assert.equal(refused.ok, false);
  getDb()
    .prepare("INSERT INTO order_vendor_confirm (order_id, vendor_id, confirmed_at) VALUES (?, ?, ?)")
    .run(teak.id, "anderson-teak", Date.now());
  getDb().prepare("UPDATE orders SET paid_at = ? WHERE id = ?").run(Date.now() - 25 * 60 * 60 * 1000, teak.id);
  const captured = startMailCapture();
  await remindUnplacedOrders();
  assert.equal(
    captured.some((message) => message.subject.includes("still needs placing") && message.text.includes(teak.number)),
    true,
  );
  stopMailCapture();
});

test("confirm and tracking require needs_placing or ordered", async () => {
  const { issueVendorOrderLink, confirmVendorOrderLink, trackVendorOrderLink, viewVendorOrderLink } = await import(
    "./server/vendor-order-link"
  );
  const { setMailDelivery, startMailCapture, stopMailCapture } = await import("./server/mail");
  const { getDb } = await import("./server/db");
  setMailDelivery(async () => undefined);
  startMailCapture();
  const cake = await paidSku("EL-HC-CAKE", { personalization: "Sam 5" });
  stopMailCapture();
  const token = issueVendorOrderLink(cake.id, "elaverix");
  getDb().prepare("UPDATE orders SET status = 'fulfilling' WHERE id = ?").run(cake.id);
  assert.equal(viewVendorOrderLink(token)?.canConfirm, false);
  assert.equal(viewVendorOrderLink(token)?.canTrack, false);
  assert.equal(confirmVendorOrderLink(token).ok, false);
  assert.equal((await trackVendorOrderLink(token, "UPS", "1Z999AA10123456784")).ok, false);
});
