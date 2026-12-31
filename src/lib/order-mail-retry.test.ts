import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { COMPANY_EMAIL } from "./company";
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
  assert.equal(receipt?.replyTo, COMPANY_EMAIL);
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

test("shopper retries keep earlier receipt hashes, skip closed orders, and reopen after a later failure", async () => {
  process.env.SMTP_HOST = "smtp.example.test";
  process.env.MAIL_FROM = "noreply@example.test";
  process.env.ORDER_ALERT_EMAIL = "ops@example.test";
  const { setMailDelivery, startMailCapture, stopMailCapture } = await import("./server/mail");
  const { sweepShopperMailRetries, shopperMailRetryRow, enrollShopperMailRetry, clearShopperMailRetry } = await import(
    "./server/order-mail-retry"
  );
  const { issueOrderToken, orderByReceiptToken, orderByDelayToken, getOrder } = await import("./server/store");
  const { sendOpsAlert, sendCustomerReceipt } = await import("./server/order-mail");
  const { getDb } = await import("./server/db");

  setMailDelivery(async () => undefined);
  startMailCapture();
  const rotated = await paidCake();
  stopMailCapture();
  const first = issueOrderToken(rotated.id, "customer_link_hash");
  const second = issueOrderToken(rotated.id, "customer_link_hash");
  assert.equal(orderByReceiptToken(first), null);
  assert.ok(orderByReceiptToken(second));

  const delay = issueOrderToken(rotated.id, "delay_refund_token_hash");
  issueOrderToken(rotated.id, "delay_refund_token_hash");
  const delayRows = getDb()
    .prepare("SELECT kind FROM order_shopper_links WHERE order_id = ?")
    .all(rotated.id) as { kind: string }[];
  assert.equal(delayRows.some((row) => row.kind === "delay_refund_token_hash"), false);
  assert.equal(orderByReceiptToken(delay), null);
  assert.ok(orderByDelayToken(delay) == null);

  let failOps = true;
  setMailDelivery(async (message) => {
    if (failOps && message.subject.includes("Paid amount")) throw new Error("smtp down");
  });
  startMailCapture();
  const mismatch = await paidCake();
  await sendOpsAlert({
    kind: "amount-mismatch",
    orderId: mismatch.id,
    number: mismatch.number,
    title: "Saved title",
    sku: mismatch.sku ?? mismatch.productId,
    qty: mismatch.qty,
    supplierOrderUrl: "https://supplier.example/order",
    expectedCents: 1200,
    paidCents: 900,
    alreadyPaid: false,
  });
  stopMailCapture();
  const stored = shopperMailRetryRow(mismatch.id, "ops:amount-mismatch");
  assert.equal(stored?.expected_cents, 1200);
  assert.equal(stored?.paid_cents, 900);
  assert.equal(stored?.already_paid, 0);
  assert.equal(stored?.title, "Saved title");
  failOps = false;
  const opsMail = startMailCapture();
  await sweepShopperMailRetries();
  const retried = opsMail.find((message) => message.subject.includes("Paid amount"));
  assert.ok(retried?.text.includes("Expected 1200 cents, Stripe reported 900 cents"));
  assert.ok(retried?.text.includes("Saved title"));
  stopMailCapture();

  const closed = await paidCake();
  enrollShopperMailRetry(closed.id, "receipt", closed.email);
  getDb().prepare("UPDATE orders SET status = 'refunded', refunded_at = ? WHERE id = ?").run(Date.now(), closed.id);
  await sweepShopperMailRetries();
  assert.equal(shopperMailRetryRow(closed.id, "receipt")?.skip_reason, "not_retryable");

  const reminder = await paidCake();
  enrollShopperMailRetry(reminder.id, "ops:reminder", "ops@example.test");
  getDb().prepare("UPDATE orders SET status = 'ordered' WHERE id = ?").run(reminder.id);
  await sweepShopperMailRetries();
  assert.equal(shopperMailRetryRow(reminder.id, "ops:reminder")?.skip_reason, "not_retryable");

  const again = await paidCake();
  enrollShopperMailRetry(again.id, "receipt", again.email);
  clearShopperMailRetry(again.id, "receipt");
  assert.equal(shopperMailRetryRow(again.id, "receipt")?.sent_at != null, true);
  setMailDelivery(async () => {
    throw new Error("smtp down");
  });
  await sendCustomerReceipt({
    orderId: again.id,
    to: again.email,
    number: again.number,
    title: "Order",
    qty: 1,
    shipDaysMin: 1,
    shipDaysMax: 7,
    token: "a".repeat(64),
  });
  assert.equal(shopperMailRetryRow(again.id, "receipt")?.sent_at, null);
  assert.equal(getOrder(again.id)?.number, again.number);
  setMailDelivery(null);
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
