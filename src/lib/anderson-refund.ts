import { ANDERSON_RETURN_BOX, ANDERSON_RETURN_LATE } from "./anderson-copy";
import { shippingIncludedSku } from "./anderson-shipping";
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
 * Each line says whether it is Anderson. Original delivery is deducted from Anderson lines only.
 * A non-Anderson line refunds its items and tax in full. The Anderson portion never goes below 0.
 * Return shipping on a line is not deducted. An Anderson line has to be unassembled, in its original box,
 * and within 14 days of delivery.
 */
export function quoteReturnRefund(
  lines: ReturnLine[],
  now: number,
  originalShippingCents = 0,
): RefundQuote | { error: string } {
  let itemCents = 0;
  let taxCents = 0;
  let andersonDue = 0;
  for (const line of lines) {
    const lineItems = line.itemCents ?? line.itemTotalCents ?? 0;
    const lineTax = line.taxCents ?? 0;
    const anderson = line.anderson === true;
    if (anderson) {
      const unassembled = line.unassembled ?? line.assembled !== true;
      const originalBox = line.originalBox ?? line.inOriginalBox === true;
      const withinWindow = now <= line.deliveredAt + RETURN_WINDOW_DAYS * DAY_MS;
      if (!withinWindow) return { error: ANDERSON_RETURN_LATE };
      if (!unassembled || !originalBox) return { error: ANDERSON_RETURN_BOX };
      andersonDue += lineItems + lineTax;
    }
    itemCents += lineItems;
    taxCents += lineTax;
  }
  const typed = Number.isFinite(originalShippingCents) && originalShippingCents > 0 ? Math.round(originalShippingCents) : 0;
  const included = lines.some((line) => line.anderson === true && shippingIncludedSku(line.productId));
  const chargedAnderson = lines.some((line) => line.anderson === true && !shippingIncludedSku(line.productId));
  const shipping = included && !chargedAnderson ? 0 : typed;
  const andersonRefund = Math.max(0, andersonDue - shipping);
  const otherDue = itemCents + taxCents - andersonDue;
  return {
    itemCents,
    taxCents,
    originalShippingCents: shipping,
    refundCents: andersonRefund + otherDue,
  };
}
