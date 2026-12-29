import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { orderChargeCents } from "./order-total";

process.env.DATABASE_PATH = join(mkdtempSync(join(tmpdir(), "xvaisle-mail-retry-")), "store.sqlite");

const SHIP = {
  name: "Ada Buyer",
  email: "ada@example.com",
  line1: "1 Example Street",
  city: "Atlanta",
  region: "GA",
  postal: "30303",
  country: "United States",
};

async function paidCake() {
  const { createPendingOrder, getOrder } = await import("./server/store");
  const { settleCheckoutSession } = await import("./server/ledger");
  const pending = createPendingOrder({ productId: "EL-HC-CAKE", qty: 1, ship: SHIP, personalization: "Sam 5" });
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
  assert.equal("error" in settled, false);
  return getOrder(pending.order.id)!;
}

test("failed receipts retry without backfill and keep an earlier receipt link", async () => {
  process.env.SMTP_HOST = "smtp.example.test";
  process.env.MAIL_FROM = "noreply@example.test";
  process.env.ORDER_ALERT_EMAIL = "ops@example.test";
  const { setMailDelivery, startMailCapture, stopMailCapture } = await import("./server/mail");
  const { sweepShopperMailRetries, shopperMailRetryRow, enrollShopperMailRetry } = await import("./server/order-mail-retry");
  const { issueOrderToken, orderByReceiptToken, getOrder } = await import("./server/store");
  const { getDb } = await import("./server/db");
  let fail = true;
  setMailDelivery(async (message) => {
    if (fail && message.subject.startsWith("Thanks!")) throw new Error("smtp down");
  });
  startMailCapture();
  const order = await paidCake();
  stopMailCapture();
  const enrolled = shopperMailRetryRow(order.id, "receipt");
  assert.ok(enrolled);
  const firstToken = issueOrderToken(order.id, "customer_link_hash");
  fail = false;
  const captured = startMailCapture();
  await sweepShopperMailRetries();
  const receipt = captured.find((message) => message.subject.includes(order.number) && message.subject.startsWith("Thanks!"));
  assert.ok(receipt);
  const retryToken = receipt?.text.match(/token=([a-f0-9]+)/)?.[1] ?? "";
  assert.equal(retryToken.length >= 32, true);
  assert.ok(orderByReceiptToken(firstToken));
  assert.ok(orderByReceiptToken(retryToken));
  assert.equal(shopperMailRetryRow(order.id, "receipt")?.sent_at != null, true);
  stopMailCapture();

  const older = await paidCake();
  getDb().prepare("DELETE FROM order_mail_retry WHERE order_id = ?").run(older.id);
  await sweepShopperMailRetries();
  assert.equal(shopperMailRetryRow(older.id, "receipt"), undefined);

  enrollShopperMailRetry(older.id, "receipt", "");
  assert.equal(shopperMailRetryRow(older.id, "receipt"), undefined);
  delete process.env.SMTP_HOST;
  enrollShopperMailRetry(older.id, "receipt", older.email);
  assert.equal(shopperMailRetryRow(older.id, "receipt"), undefined);
  setMailDelivery(null);
  assert.equal(getOrder(order.id)?.number, order.number);
});

test("startup mail sweeps stay in the background and do not overlap", async () => {
  const source = readFileSync(join(process.cwd(), "src/instrumentation.ts"), "utf8");
  assert.equal(source.includes("await sweepPaidOrderMail"), false);
  assert.equal(source.includes("startMailSweepsBackground"), true);
  const { startMailSweepsBackground, sweepMailRetries, mailSweepIsActive } = await import("./server/mail-sweeps");
  const first = sweepMailRetries();
  const second = await sweepMailRetries();
  assert.equal(second.skipped, true);
  await first;
  assert.equal(mailSweepIsActive(), false);
  const started = Date.now();
  startMailSweepsBackground();
  assert.equal(Date.now() - started < 50, true);
});
