import assert from "node:assert/strict";
import test from "node:test";
import { quoteReturnRefund } from "./anderson-refund";

const DAY = 24 * 60 * 60 * 1000;
const delivered = Date.UTC(2026, 11, 1);

test("Anderson return within 14 days, unassembled and boxed, refunds 85 percent", () => {
  const quoted = quoteReturnRefund(
    [{ productId: "KC-033", itemTotalCents: 10000, deliveredAt: delivered, assembled: false, inOriginalBox: true }],
    delivered + 14 * DAY,
  );
  assert.deepEqual(quoted, { refundCents: 8500 });
});

test("Anderson return on day 15 is refused", () => {
  const quoted = quoteReturnRefund(
    [{ productId: "KC-033", itemTotalCents: 10000, deliveredAt: delivered, assembled: false, inOriginalBox: true }],
    delivered + 15 * DAY,
  );
  assert.ok("error" in quoted);
});

test("Anderson return that was assembled is refused", () => {
  const quoted = quoteReturnRefund(
    [{ productId: "KC-033", itemTotalCents: 10000, deliveredAt: delivered, assembled: true, inOriginalBox: true }],
    delivered + DAY,
  );
  assert.ok("error" in quoted);
});

test("a non-Anderson item refunds in full", () => {
  const quoted = quoteReturnRefund(
    [{ productId: "other-pan", itemTotalCents: 2000, deliveredAt: delivered, assembled: true, inOriginalBox: false }],
    delivered + 40 * DAY,
  );
  assert.deepEqual(quoted, { refundCents: 2000 });
});

test("a mixed order applies the fee only to the Anderson line", () => {
  const quoted = quoteReturnRefund(
    [
      { productId: "KC-033", itemTotalCents: 10000, deliveredAt: delivered, assembled: false, inOriginalBox: true },
      { productId: "other-pan", itemTotalCents: 2000, deliveredAt: delivered, assembled: false, inOriginalBox: true },
    ],
    delivered + DAY,
  );
  assert.deepEqual(quoted, { refundCents: 10500 });
});

test("an Anderson item that is not in the original box is refused", () => {
  const quoted = quoteReturnRefund(
    [
      {
        itemCents: 10000,
        taxCents: 800,
        shippingCents: 500,
        anderson: true,
        unassembled: true,
        originalBox: false,
        deliveredAt: delivered,
      },
    ],
    delivered + DAY,
  );
  assert.ok("error" in quoted);
});

test("an Anderson item on day 15 is refused when the flags are explicit", () => {
  const quoted = quoteReturnRefund(
    [
      {
        itemCents: 10000,
        taxCents: 800,
        shippingCents: 0,
        anderson: true,
        unassembled: true,
        originalBox: true,
        deliveredAt: delivered,
      },
    ],
    delivered + 15 * DAY,
  );
  assert.ok("error" in quoted);
});

test("tax is refunded in full and return shipping is not deducted", () => {
  const quoted = quoteReturnRefund(
    [
      {
        itemCents: 10000,
        taxCents: 800,
        shippingCents: 1200,
        anderson: true,
        unassembled: true,
        originalBox: true,
        deliveredAt: delivered,
      },
    ],
    delivered + DAY,
  );
  assert.deepEqual(quoted, { refundCents: 9300 });
});

test("a non-Anderson item has no fee", () => {
  const quoted = quoteReturnRefund(
    [
      {
        itemCents: 2000,
        taxCents: 160,
        shippingCents: 400,
        anderson: false,
        unassembled: false,
        originalBox: false,
        deliveredAt: delivered,
      },
    ],
    delivered + 40 * DAY,
  );
  assert.deepEqual(quoted, { refundCents: 2160 });
});

test("a mixed order quotes each line", () => {
  const quoted = quoteReturnRefund(
    [
      {
        itemCents: 10000,
        taxCents: 800,
        shippingCents: 0,
        anderson: true,
        unassembled: true,
        originalBox: true,
        deliveredAt: delivered,
      },
      {
        itemCents: 2000,
        taxCents: 100,
        shippingCents: 300,
        anderson: false,
        unassembled: false,
        originalBox: false,
        deliveredAt: delivered,
      },
    ],
    delivered + DAY,
  );
  assert.deepEqual(quoted, { refundCents: 11400 });
});
