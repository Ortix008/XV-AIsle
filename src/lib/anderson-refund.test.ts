import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { ANDERSON_RETURN_LATE } from "./anderson-copy";
import { quoteReturnRefund } from "./anderson-refund";

const DAY = 24 * 60 * 60 * 1000;
const delivered = Date.UTC(2026, 11, 1);

test("a deduction for original delivery comes out of items plus tax", () => {
  const quoted = quoteReturnRefund(
    [
      {
        itemCents: 10000,
        taxCents: 800,
        anderson: true,
        unassembled: true,
        originalBox: true,
        deliveredAt: delivered,
      },
    ],
    delivered + DAY,
    1200,
  );
  assert.deepEqual(quoted, {
    itemCents: 10000,
    taxCents: 800,
    originalShippingCents: 1200,
    refundCents: 9600,
  });
});

test("tax is refunded in full and return shipping on the line is not deducted", () => {
  const quoted = quoteReturnRefund(
    [
      {
        itemCents: 10000,
        taxCents: 800,
        shippingCents: 500,
        anderson: true,
        unassembled: true,
        originalBox: true,
        deliveredAt: delivered,
      },
    ],
    delivered + DAY,
    0,
  );
  assert.ok("refundCents" in quoted);
  assert.equal(quoted.taxCents, 800);
  assert.equal(quoted.refundCents, 10800);
});

test("the refund floors at 0 when original delivery is larger than items plus tax", () => {
  const quoted = quoteReturnRefund(
    [
      {
        productId: "charged-pan",
        itemTotalCents: 10000,
        anderson: true,
        deliveredAt: delivered,
        assembled: false,
        inOriginalBox: true,
      },
    ],
    delivered + 14 * DAY,
    25000,
  );
  assert.deepEqual(quoted, {
    itemCents: 10000,
    taxCents: 0,
    originalShippingCents: 25000,
    refundCents: 0,
  });
});

test("a shipping-included teak SKU deducts nothing even when a delivery cost is typed", () => {
  const quoted = quoteReturnRefund(
    [
      {
        productId: "KC-033",
        itemCents: 10000,
        taxCents: 800,
        anderson: true,
        unassembled: true,
        originalBox: true,
        deliveredAt: delivered,
      },
    ],
    delivered + DAY,
    1200,
  );
  assert.deepEqual(quoted, {
    itemCents: 10000,
    taxCents: 800,
    originalShippingCents: 0,
    refundCents: 10800,
  });
});

test("an empty original delivery cost deducts nothing", () => {
  const quoted = quoteReturnRefund(
    [{ productId: "KC-033", itemTotalCents: 10000, anderson: true, deliveredAt: delivered, assembled: false, inOriginalBox: true }],
    delivered + DAY,
  );
  assert.ok("refundCents" in quoted);
  assert.equal(quoted.originalShippingCents, 0);
  assert.equal(quoted.refundCents, 10000);
});

test("Anderson return on day 15 is refused", () => {
  const quoted = quoteReturnRefund(
    [{ productId: "KC-033", itemTotalCents: 10000, anderson: true, deliveredAt: delivered, assembled: false, inOriginalBox: true }],
    delivered + 15 * DAY,
    500,
  );
  assert.deepEqual(quoted, { error: ANDERSON_RETURN_LATE });
});

test("Anderson return that was assembled is refused", () => {
  const quoted = quoteReturnRefund(
    [{ productId: "KC-033", itemTotalCents: 10000, anderson: true, deliveredAt: delivered, assembled: true, inOriginalBox: true }],
    delivered + DAY,
  );
  assert.ok("error" in quoted);
});

test("an Anderson item that is not in the original box is refused", () => {
  const quoted = quoteReturnRefund(
    [
      {
        itemCents: 10000,
        taxCents: 800,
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

test("a non-Anderson item refunds items plus tax", () => {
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
    300,
  );
  assert.deepEqual(quoted, {
    itemCents: 2000,
    taxCents: 160,
    originalShippingCents: 300,
    refundCents: 2160,
  });
});

test("a non-Anderson order refunds items and tax when a delivery cost is typed", () => {
  const quoted = quoteReturnRefund(
    [
      {
        itemCents: 4000,
        taxCents: 320,
        anderson: false,
        unassembled: false,
        originalBox: false,
        deliveredAt: delivered,
      },
    ],
    delivered + 20 * DAY,
    1000,
  );
  assert.deepEqual(quoted, {
    itemCents: 4000,
    taxCents: 320,
    originalShippingCents: 1000,
    refundCents: 4320,
  });
});

test("a mixed order subtracts original delivery once", () => {
  const quoted = quoteReturnRefund(
    [
      {
        itemCents: 10000,
        taxCents: 800,
        anderson: true,
        unassembled: true,
        originalBox: true,
        deliveredAt: delivered,
      },
      {
        itemCents: 2000,
        taxCents: 100,
        anderson: false,
        unassembled: false,
        originalBox: false,
        deliveredAt: delivered,
      },
    ],
    delivered + DAY,
    500,
  );
  assert.deepEqual(quoted, {
    itemCents: 12000,
    taxCents: 900,
    originalShippingCents: 500,
    refundCents: 12400,
  });
});

test("a mixed order deducts original delivery from the Anderson lines only", () => {
  const quoted = quoteReturnRefund(
    [
      {
        itemCents: 1000,
        taxCents: 0,
        anderson: true,
        unassembled: true,
        originalBox: true,
        deliveredAt: delivered,
      },
      {
        itemCents: 4000,
        taxCents: 320,
        anderson: false,
        deliveredAt: delivered,
      },
    ],
    delivered + DAY,
    5000,
  );
  assert.ok("refundCents" in quoted);
  assert.equal(quoted.refundCents, 4320);
});

test("the refund equals items plus tax minus shipping for several prices", () => {
  const prices = [1000, 3333, 10000, 24999];
  for (const itemCents of prices) {
    const taxCents = 80;
    const shipping = 450;
    const quoted = quoteReturnRefund(
      [
        {
          itemCents,
          taxCents,
          anderson: true,
          unassembled: true,
          originalBox: true,
          deliveredAt: delivered,
        },
      ],
      delivered + DAY,
      shipping,
    );
    assert.ok("refundCents" in quoted);
    assert.equal(quoted.refundCents, itemCents + taxCents - shipping);
  }
  const source = readFileSync(new URL("./anderson-refund.ts", import.meta.url), "utf8");
  assert.equal(source.includes("0.15"), false);
  assert.equal(source.includes("RESTOCK"), false);
  assert.equal(/percent/i.test(source), false);
});
