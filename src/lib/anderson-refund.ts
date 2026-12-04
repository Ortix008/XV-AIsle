import { ANDERSON_RETURN_BOX, andersonBySku } from "./anderson-teak";
import { RETURN_WINDOW_DAYS } from "./policies";

const DAY_MS = 24 * 60 * 60 * 1000;

/** 15 percent, as a fraction of the item total. Rounded with Math.round, the same as other refund shares. */
export const ANDERSON_RESTOCK_NUMERATOR = 15;
export const ANDERSON_RESTOCK_DENOMINATOR = 100;

export type ReturnLine = {
  productId: string;
  itemTotalCents: number;
  deliveredAt: number;
  assembled: boolean;
  inOriginalBox: boolean;
};

/**
 * Anderson lines refund the item total minus 15 percent when the return is unassembled,
 * in the original box, and within 14 days of delivery. Anything else on an Anderson line is refused.
 * Other items refund in full. A mixed order is decided per line.
 */
export function quoteReturnRefund(lines: ReturnLine[], now: number): { refundCents: number } | { error: string } {
  let refundCents = 0;
  for (const line of lines) {
    const sku = andersonBySku(line.productId);
    if (!sku?.visible) {
      refundCents += line.itemTotalCents;
      continue;
    }
    const withinWindow = now <= line.deliveredAt + RETURN_WINDOW_DAYS * DAY_MS;
    if (!withinWindow || line.assembled || !line.inOriginalBox) {
      return { error: ANDERSON_RETURN_BOX };
    }
    const fee = Math.round((line.itemTotalCents * ANDERSON_RESTOCK_NUMERATOR) / ANDERSON_RESTOCK_DENOMINATOR);
    refundCents += line.itemTotalCents - fee;
  }
  return { refundCents };
}
