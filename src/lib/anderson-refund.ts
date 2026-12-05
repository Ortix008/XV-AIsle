import { ANDERSON_RETURN_BOX, andersonBySku } from "./anderson-teak";
import { RETURN_WINDOW_DAYS } from "./policies";

const DAY_MS = 24 * 60 * 60 * 1000;

export type ReturnLine = {
  productId?: string;
  /** Item total. `itemCents` is the same amount under the newer field name. */
  itemTotalCents?: number;
  itemCents?: number;
  taxCents?: number;
  shippingCents?: number;
  deliveredAt: number;
  assembled?: boolean;
  inOriginalBox?: boolean;
  anderson?: boolean;
  unassembled?: boolean;
  originalBox?: boolean;
};

export type RefundQuote = {
  refundCents: number;
  itemCents: number;
  taxCents: number;
  originalShippingCents: number;
};

/**
 * Quote only. Nothing here moves money or calls Stripe.
 * Refund is the item totals plus tax, minus the original delivery cost an operator entered for the order.
 * That cost defaults to 0. The result never goes below 0. Return shipping is not deducted.
 * An Anderson line still has to be unassembled, in its original box, and within 14 days of delivery.
 */
export function quoteReturnRefund(
  lines: ReturnLine[],
  now: number,
  originalShippingCents = 0,
): RefundQuote | { error: string } {
  let itemCents = 0;
  let taxCents = 0;
  for (const line of lines) {
    const lineItems = line.itemCents ?? line.itemTotalCents ?? 0;
    const lineTax = line.taxCents ?? 0;
    const anderson = line.anderson ?? Boolean(line.productId && andersonBySku(line.productId));
    if (anderson) {
      const unassembled = line.unassembled ?? line.assembled !== true;
      const originalBox = line.originalBox ?? line.inOriginalBox === true;
      const withinWindow = now <= line.deliveredAt + RETURN_WINDOW_DAYS * DAY_MS;
      if (!withinWindow || !unassembled || !originalBox) {
        return { error: ANDERSON_RETURN_BOX };
      }
    }
    itemCents += lineItems;
    taxCents += lineTax;
  }
  const shipping = Number.isFinite(originalShippingCents) && originalShippingCents > 0 ? Math.round(originalShippingCents) : 0;
  return {
    itemCents,
    taxCents,
    originalShippingCents: shipping,
    refundCents: Math.max(0, itemCents + taxCents - shipping),
  };
}
