import assert from "node:assert/strict";
import test from "node:test";
import { isUnpaidStatus } from "./order-status";
import { showShipActions } from "../components/orders-view";

test("pending and expired orders cannot ship, deliver, email, or book money", async () => {
  assert.equal(isUnpaidStatus("pending"), true);
  assert.equal(isUnpaidStatus("expired"), true);
  assert.equal(isUnpaidStatus("paid"), false);
  assert.equal(showShipActions("pending"), false);
  assert.equal(showShipActions("expired"), false);
  assert.equal(showShipActions("paid"), true);

  const { getDb } = await import("./server/db");
  const { markShipped } = await import("./server/store");
  const { markDelivered, approvePayout } = await import("./server/ledger");
  const { sendDelayNotice, notifyUnshippedDelays } = await import("./server/order-routing");
  const { recordPaidSale } = await import("./server/money-flow");
  const now = Date.now() - 40 * 24 * 60 * 60 * 1000;
  const pendingId = `ord-unpaid-pending-${now}`;
  const expiredId = `ord-unpaid-expired-${now}`;
  getDb()
    .prepare(
      `INSERT INTO orders (
         id, number, product_id, account_id, customer_name, email, qty, amount_cents,
         ship_line1, ship_city, ship_region, ship_postal, ship_country, status, created_at, paid_at
       ) VALUES
         (?, ?, 'XV-TEST-1', 'acct', 'A', 'unpaid@example.com', 1, 100, '100 Example Street', 'Miami', 'FL', '33101', 'US', 'pending', ?, ?),
         (?, ?, 'XV-TEST-1', 'acct', 'A', 'unpaid@example.com', 1, 100, '100 Example Street', 'Miami', 'FL', '33101', 'US', 'expired', ?, ?)`,
    )
    .run(pendingId, `XV-UP-${now}`, now, now, expiredId, `XV-UE-${now}`, now, now);

  for (const id of [pendingId, expiredId]) {
    const shipped = markShipped(id, "UPS", "1Z999AA10123456784");
    assert.equal("error" in shipped ? shipped.error : "", "This order is not paid.");
    const delivered = await markDelivered(id);
    assert.equal("error" in delivered ? delivered.error : "", "This order is not paid.");
    const payout = await approvePayout(id);
    assert.equal("error" in payout ? payout.error : "", "This order is not paid.");
    const delay = await sendDelayNotice(id, "2099-01-02");
    assert.equal("error" in delay ? delay.error : "", "This order is not paid.");
    recordPaidSale(id);
    const money = getDb().prepare("SELECT order_id FROM order_money WHERE order_id = ?").get(id);
    assert.equal(money, undefined);
    const row = getDb().prepare("SELECT status, carrier, delay_notice_sent_at FROM orders WHERE id = ?").get(id) as {
      status: string;
      carrier: string | null;
      delay_notice_sent_at: number | null;
    };
    assert.equal(row.carrier, null);
    assert.equal(row.delay_notice_sent_at, null);
    assert.equal(row.status === "pending" || row.status === "expired", true);
  }
  const noticed = await notifyUnshippedDelays(Date.now());
  const pendingNotice = getDb().prepare("SELECT delay_notice_sent_at FROM orders WHERE id = ?").get(pendingId) as {
    delay_notice_sent_at: number | null;
  };
  const expiredNotice = getDb().prepare("SELECT delay_notice_sent_at FROM orders WHERE id = ?").get(expiredId) as {
    delay_notice_sent_at: number | null;
  };
  assert.equal(pendingNotice.delay_notice_sent_at, null);
  assert.equal(expiredNotice.delay_notice_sent_at, null);
  assert.equal(typeof noticed.noticed, "number");
});
