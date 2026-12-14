import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { OrderCard } from "../components/order-card";
import { quoteReturnRefund } from "./anderson-refund";
import { FLORIDA_STATE_ZIP_MISMATCH, quoteFloridaSalesTax } from "./florida-tax";
import { orderChargeCents } from "./order-total";
import { QA_TEST_BANNER } from "./shelf-copy";
import type { StripeSession } from "./server/stripe";

process.env.DATABASE_PATH = join(mkdtempSync(join(tmpdir(), "xvaisle-settle-")), "store.sqlite");

const TEST_KEY = "sk_test_settle_check";

type Ship = {
  name: string;
  email: string;
  line1: string;
  city: string;
  region: string;
  postal: string;
  country: string;
};

function paidSession(id: string, orderId: string, total: number): StripeSession {
  return {
    id,
    url: null,
    status: "complete",
    payment_status: "paid",
    customer: null,
    subscription: null,
    amount_total: total,
    metadata: { kind: "order", order_id: orderId },
    payment_intent: `pi_${id}`,
  };
}

function shipTo(region: string, postal: string, city: string): Ship {
  return {
    name: "Ada Buyer",
    email: "ada@example.com",
    line1: "1 Orange Ave",
    city,
    region,
    postal,
    country: "United States",
  };
}

test("receipt and order card show item, tax, and the amount charged", () => {
  const facts = {
    number: "XV-33",
    title: "Kuta chair",
    qty: 1,
    amountCents: 35400,
    taxCents: 2301,
    taxLabel: "Florida sales tax (Orange County, 6.5%)",
  };
  const card = renderToStaticMarkup(createElement(OrderCard, { facts }));
  assert.match(card, />Item</);
  assert.match(card, /\$354\.00/);
  assert.match(card, />Tax</);
  assert.match(card, /\$23\.01/);
  assert.match(card, />Paid</);
  assert.match(card, /\$377\.01/);
  assert.equal(card.includes("$354.00</dd>"), true);

  const plain = {
    number: "XV-33",
    title: "Kuta chair",
    qty: 1,
    amountCents: 35400,
    taxCents: 2301,
    taxLabel: facts.taxLabel,
    receiptUrl: "http://127.0.0.1/r",
    shipDaysMin: 1,
    shipDaysMax: 2,
  };
  return import("./server/order-mail").then(({ receiptHtml, receiptText }) => {
    const text = receiptText(plain);
    const html = receiptHtml(plain);
    assert.match(text, /Item: \$354\.00/);
    assert.match(text, /Tax: \$23\.01/);
    assert.match(text, /Paid: \$377\.01/);
    assert.equal((html.match(/>Item</g) ?? []).length, 1);
    assert.match(html, /Kuta chair/);
    assert.match(html, /\$354\.00/);
    assert.match(html, />Tax</);
    assert.match(html, /\$23\.01/);
    assert.match(html, />Paid</);
    assert.match(html, /\$377\.01/);
    const noTax = receiptText({ ...plain, taxCents: 0, taxLabel: null });
    assert.match(noTax, /Paid: \$354\.00/);
    assert.equal(noTax.includes("Item:"), false);
  });
});

test("Florida settle, webhook, delay refund, and a stuck unpaid order", async () => {
  const previousKey = process.env.STRIPE_SECRET_KEY;
  const previousOpen = process.env.CHECKOUT_OPEN;
  const previousPrices = process.env.SHOW_PRICES;
  process.env.STRIPE_SECRET_KEY = TEST_KEY;
  process.env.CHECKOUT_OPEN = "1";
  process.env.SHOW_PRICES = "1";

  const { setMailDelivery } = await import("./server/mail");
  const { setStripeFetch } = await import("./server/stripe");
  const { createPendingOrder, getOrder, attachStripeSession, issueOrderToken } = await import("./server/store");
  const { settleCheckoutSession } = await import("./server/ledger");
  const { acceptStripeEvent } = await import("./server/stripe-events");
  const { acceptDelayRefund } = await import("./server/order-routing");
  const { GET } = await import("../app/api/store/checkout/route");

  setMailDelivery(async () => undefined);
  let sessionBody: StripeSession = paidSession("cs_test_unset", "unset", 0);
  let refundAmount = "";
  setStripeFetch(async (url, init) => {
    const href = String(url);
    if (href.includes("/v1/refunds")) {
      refundAmount = new URLSearchParams(String(init?.body ?? "")).get("amount") ?? "";
      return Response.json({ id: "re_test_delay", status: "succeeded" });
    }
    if (href.includes("/v1/checkout/sessions/")) return Response.json(sessionBody);
    return Response.json({ id: "ok" });
  });

  try {
    const spelled = createPendingOrder({
      productId: "KC-033",
      qty: 1,
      ship: shipTo("Fla.", "32801", "Orlando"),
    });
    assert.ok(!("error" in spelled), "error" in spelled ? spelled.error : "");
    if (!("error" in spelled)) {
      assert.equal(spelled.order.amountCents, 35400);
      assert.equal(spelled.order.taxCents, 2301);
      assert.equal(spelled.order.productId, "KC-033");
    }

    const mismatchZip = createPendingOrder({
      productId: "KC-033",
      qty: 1,
      ship: shipTo("GA", "32801", "Orlando"),
    });
    assert.deepEqual(mismatchZip, { error: FLORIDA_STATE_ZIP_MISMATCH });
    const mismatchState = createPendingOrder({
      productId: "KC-033",
      qty: 1,
      ship: shipTo("FL", "30303", "Atlanta"),
    });
    assert.deepEqual(mismatchState, { error: FLORIDA_STATE_ZIP_MISMATCH });

    const one = createPendingOrder({ productId: "KC-033", qty: 1, ship: shipTo("FL", "32801", "Orlando") });
    assert.ok(!("error" in one), "error" in one ? one.error : "");
    if ("error" in one) return;
    assert.equal(one.order.taxCents, 2301);
    const oneCharge = orderChargeCents(one.order.amountCents, one.order.taxCents);
    assert.equal(oneCharge, 37701);

    const refused = await settleCheckoutSession(paidSession("cs_test_mismatch", one.order.id, one.order.amountCents));
    assert.deepEqual(refused, { error: "The paid amount does not match this order." });
    assert.equal(getOrder(one.order.id)?.status, "pending");

    const off = await settleCheckoutSession(paidSession("cs_test_off_by_one", one.order.id, oneCharge + 1));
    assert.deepEqual(off, { error: "The paid amount does not match this order." });
    assert.equal(getOrder(one.order.id)?.status, "pending");

    attachStripeSession(one.order.id, "cs_test_revisit");
    sessionBody = paidSession("cs_test_revisit", one.order.id, one.order.amountCents);
    const firstLanding = await GET(new Request("http://127.0.0.1/api/store/checkout?session_id=cs_test_revisit"));
    const firstBody = (await firstLanding.json()) as { error?: string; summary?: unknown };
    assert.equal(firstBody.error, "The paid amount does not match this order.");
    assert.equal(firstBody.summary, undefined);
    assert.equal(getOrder(one.order.id)?.status, "pending");

    sessionBody = { ...sessionBody, amount_total: oneCharge };
    const recovered = await GET(new Request("http://127.0.0.1/api/store/checkout?session_id=cs_test_revisit"));
    assert.equal(recovered.status, 200);
    const recoveredBody = (await recovered.json()) as {
      testBanner?: string | null;
      summary?: { amountCents?: number; taxCents?: number };
    };
    assert.equal(recoveredBody.testBanner, QA_TEST_BANNER);
    assert.equal(recoveredBody.summary?.amountCents, 35400);
    assert.equal(recoveredBody.summary?.taxCents, 2301);
    assert.notEqual(getOrder(one.order.id)?.status, "pending");

    const again = await GET(new Request("http://127.0.0.1/api/store/checkout?session_id=cs_test_revisit"));
    assert.equal(again.status, 200);
    const againBody = (await again.json()) as { testBanner?: string | null };
    assert.equal(againBody.testBanner, QA_TEST_BANNER);
    assert.notEqual(getOrder(one.order.id)?.status, "pending");

    const two = createPendingOrder({ productId: "KC-033", qty: 2, ship: shipTo("Florida", "32801", "Orlando") });
    assert.ok(!("error" in two), "error" in two ? two.error : "");
    if ("error" in two) return;
    const expectedTwo = quoteFloridaSalesTax({ region: "FL", postal: "32801", unitCents: 35400, qty: 2 });
    assert.ok(!("error" in expectedTwo));
    if (!("error" in expectedTwo)) assert.equal(two.order.taxCents, expectedTwo.taxCents);
    const twoCharge = orderChargeCents(two.order.amountCents, two.order.taxCents);
    const settledTwo = await settleCheckoutSession(paidSession("cs_test_qty2", two.order.id, twoCharge));
    assert.equal("order" in settledTwo, true);
    assert.notEqual(getOrder(two.order.id)?.status, "pending");

    const georgia = createPendingOrder({
      productId: "KC-033",
      qty: 1,
      ship: shipTo("GA", "30303", "Atlanta"),
    });
    assert.ok(!("error" in georgia), "error" in georgia ? georgia.error : "");
    if ("error" in georgia) return;
    assert.equal(georgia.order.taxCents ?? 0, 0);
    const settledGa = await settleCheckoutSession(
      paidSession("cs_test_ga", georgia.order.id, georgia.order.amountCents),
    );
    assert.equal("order" in settledGa, true);
    assert.notEqual(getOrder(georgia.order.id)?.status, "pending");

    const hooked = createPendingOrder({ productId: "KC-033", qty: 1, ship: shipTo("fl", "32801", "Orlando") });
    assert.ok(!("error" in hooked), "error" in hooked ? hooked.error : "");
    if ("error" in hooked) return;
    const hookCharge = orderChargeCents(hooked.order.amountCents, hooked.order.taxCents);
    sessionBody = paidSession("cs_test_hook", hooked.order.id, hookCharge);
    const raw = JSON.stringify({
      id: "evt_test_fl_hook",
      type: "checkout.session.completed",
      data: { object: { id: "cs_test_hook" } },
    });
    const secret = "whsec_test_settle";
    const stamp = Math.floor(Date.now() / 1000);
    const signature = createHmac("sha256", secret).update(`${stamp}.${raw}`).digest("hex");
    const accepted = await acceptStripeEvent(raw, `t=${stamp},v1=${signature}`, secret);
    assert.equal(accepted.status, 200);
    assert.notEqual(getOrder(hooked.order.id)?.status, "pending");

    const { startMailCapture, stopMailCapture } = await import("./server/mail");
    const previousAlert = process.env.ORDER_ALERT_EMAIL;
    process.env.ORDER_ALERT_EMAIL = "ops@example.com";
    const alertOrder = createPendingOrder({
      productId: "KC-033",
      qty: 1,
      ship: shipTo("Orlando FL", "32801", "Orlando"),
    });
    assert.ok(!("error" in alertOrder), "error" in alertOrder ? alertOrder.error : "");
    if ("error" in alertOrder) return;
    assert.equal(alertOrder.order.shipRegion, "FL");
    assert.equal(alertOrder.order.shipCity, "Orlando");
    const alertCharge = orderChargeCents(alertOrder.order.amountCents, alertOrder.order.taxCents);
    sessionBody = paidSession("cs_test_amount_alert", alertOrder.order.id, 1);
    const mail = startMailCapture();
    const alertRaw = JSON.stringify({
      id: "evt_test_amount_mismatch",
      type: "checkout.session.completed",
      data: { object: { id: "cs_test_amount_alert" } },
    });
    const alertStamp = Math.floor(Date.now() / 1000);
    const alertSignature = createHmac("sha256", secret).update(`${alertStamp}.${alertRaw}`).digest("hex");
    const alerted = await acceptStripeEvent(alertRaw, `t=${alertStamp},v1=${alertSignature}`, secret);
    const alertMessages = stopMailCapture();
    assert.equal(alerted.status, 200);
    assert.equal(getOrder(alertOrder.order.id)?.status, "pending");
    assert.ok(alertCharge > 1);
    assert.equal(mail.length > 0, true);
    assert.match(alertMessages.map((message) => message.text).join("\n"), /does not match/);
    assert.match(alertMessages.map((message) => message.subject).join("\n"), /does not match/);
    assert.match(alertMessages.map((message) => message.text).join("\n"), /The order was not marked paid/);

    sessionBody = paidSession("cs_test_already_paid_mismatch", one.order.id, 1);
    const paidMail = startMailCapture();
    const paidRaw = JSON.stringify({
      id: "evt_test_amount_mismatch_paid",
      type: "checkout.session.completed",
      data: { object: { id: "cs_test_already_paid_mismatch" } },
    });
    const paidStamp = Math.floor(Date.now() / 1000);
    const paidSignature = createHmac("sha256", secret).update(`${paidStamp}.${paidRaw}`).digest("hex");
    const paidAlert = await acceptStripeEvent(paidRaw, `t=${paidStamp},v1=${paidSignature}`, secret);
    const paidMessages = stopMailCapture();
    assert.equal(paidAlert.status, 200);
    assert.equal(getOrder(one.order.id)?.status, "needs_placing");
    assert.equal(paidMail.length > 0, true);
    assert.match(paidMessages.map((message) => message.text).join("\n"), /The order was already paid; no change made/);
    if (previousAlert === undefined) delete process.env.ORDER_ALERT_EMAIL;
    else process.env.ORDER_ALERT_EMAIL = previousAlert;

    const cityState = createPendingOrder({
      productId: "KC-033",
      qty: 1,
      ship: shipTo("FL", "32801", "Orlando FL"),
    });
    assert.ok(!("error" in cityState), "error" in cityState ? cityState.error : "");
    if (!("error" in cityState)) {
      assert.equal(cityState.order.shipCity, "Orlando");
      assert.equal(cityState.order.shipRegion, "FL");
    }

    const delayed = createPendingOrder({ productId: "KC-033", qty: 1, ship: shipTo("FL", "32801", "Orlando") });
    assert.ok(!("error" in delayed), "error" in delayed ? delayed.error : "");
    if ("error" in delayed) return;
    const charged = orderChargeCents(delayed.order.amountCents, delayed.order.taxCents);
    const quote = quoteReturnRefund(
      [
        {
          productId: "KC-033",
          itemCents: delayed.order.amountCents,
          taxCents: delayed.order.taxCents ?? 0,
          deliveredAt: Date.now(),
          anderson: true,
          unassembled: true,
          originalBox: true,
        },
      ],
      Date.now(),
      0,
    );
    assert.ok(!("error" in quote));
    if (!("error" in quote)) assert.equal(quote.refundCents, charged);
    const { getDb } = await import("./server/db");
    getDb()
      .prepare(
        "UPDATE orders SET status = 'paid', charge_id = ?, payment_intent_id = ?, delay_notice_sent_at = ? WHERE id = ?",
      )
      .run("ch_test_delay", "pi_test_delay", Date.now(), delayed.order.id);
    const token = issueOrderToken(delayed.order.id, "delay_refund_token_hash");
    const refunded = await acceptDelayRefund(token);
    assert.equal(refunded.status, 200);
    assert.equal(refundAmount, String(charged));
    assert.equal(getOrder(delayed.order.id)?.status, "refunded");
  } finally {
    setStripeFetch(null);
    setMailDelivery(null);
    if (previousKey === undefined) delete process.env.STRIPE_SECRET_KEY;
    else process.env.STRIPE_SECRET_KEY = previousKey;
    if (previousOpen === undefined) delete process.env.CHECKOUT_OPEN;
    else process.env.CHECKOUT_OPEN = previousOpen;
    if (previousPrices === undefined) delete process.env.SHOW_PRICES;
    else process.env.SHOW_PRICES = previousPrices;
  }
});
