import { ANDERSON_RETURN_BOX, andersonBySku } from "./anderson-teak";
import { RETURN_WINDOW_DAYS } from "./policies";

const DAY_MS = 24 * 60 * 60 * 1000;

/** 15 percent, as a fraction of the item total. Rounded with Math.round, the same as other refund shares. */
export const ANDERSON_RESTOCK_NUMERATOR = 15;
export const ANDERSON_RESTOCK_DENOMINATOR = 100;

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

/**
 * Quote only. Nothing here moves money.
 * Tax is added back in full. Shipping is not deducted.
 * The 15 percent fee applies only to an Anderson item total, and only when that item
 * is unassembled, in its original box, and within 14 days of delivery.
 * Any other Anderson line is refused. Other lines have no fee.
 */
export function quoteReturnRefund(lines: ReturnLine[], now: number): { refundCents: number } | { error: string } {
  let refundCents = 0;
  for (const line of lines) {
    const itemCents = line.itemCents ?? line.itemTotalCents ?? 0;
    const taxCents = line.taxCents ?? 0;
    const anderson = line.anderson ?? Boolean(line.productId && andersonBySku(line.productId));
    if (!anderson) {
      refundCents += itemCents + taxCents;
      continue;
    }
    const unassembled = line.unassembled ?? line.assembled !== true;
    const originalBox = line.originalBox ?? line.inOriginalBox === true;
    const withinWindow = now <= line.deliveredAt + RETURN_WINDOW_DAYS * DAY_MS;
    if (!withinWindow || !unassembled || !originalBox) {
      return { error: ANDERSON_RETURN_BOX };
    }
    const fee = Math.round((itemCents * ANDERSON_RESTOCK_NUMERATOR) / ANDERSON_RESTOCK_DENOMINATOR);
    refundCents += itemCents - fee + taxCents;
  }
  return { refundCents };
}
