import { awaitingShipment, SHOPPER_PLACE, usSupplierConfirmed } from "@/lib/order-facts";
import { shopperOrderEta } from "@/lib/server/anderson-window";
import { RETURNS_EMAILED } from "@/lib/return-address";
import { formatOrderReturn } from "./supplier-returns";
import { floridaTaxLabel } from "@/lib/florida-tax";
import { getListing, type StoreOrder } from "./store";
import { elaverixReturnsShopperLine, elaverixRushShipLine, isElaverixSku } from "@/lib/elaverix";
import { ALPCOUR_RETURNS_LINE, ALPCOUR_TIMING_LINE, isAlpcourSku } from "@/lib/alpcour";
import { supportAddress } from "@/lib/signup-copy";

export type OrderSummary = {
  number: string;
  title: string;
  qty: number;
  amountCents: number;
  taxCents: number | null;
  rushCents: number | null;
  personalization: string | null;
  rush: boolean | null;
  taxLabel: string | null;
  shipsFrom: string | null;
  eta: string | null;
  returnAddress: string | null;
  productId: string;
};

export function orderSummary(order: StoreOrder): OrderSummary {
  const listing = getListing(order.productId);
  return {
    number: order.number,
    title: order.title ?? listing?.title ?? "Order",
    qty: order.qty,
    amountCents: order.amountCents,
    taxCents: order.taxCents,
    rushCents: order.rushCents,
    personalization: order.personalization,
    rush: isElaverixSku(order.productId) ? order.rush : null,
    taxLabel: order.shipCounty && order.taxCents ? floridaTaxLabel(order.shipCounty) : null,
    shipsFrom: listing && usSupplierConfirmed(listing) ? SHOPPER_PLACE : null,
    eta: awaitingShipment(order)
      ? isElaverixSku(order.productId) && order.rush
        ? elaverixRushShipLine(order.paidAt)
        : isAlpcourSku(order.productId)
          ? ALPCOUR_TIMING_LINE
          : shopperOrderEta(listing)
      : null,
    returnAddress: isElaverixSku(order.productId)
      ? elaverixReturnsShopperLine(order.productId).replaceAll("{SUPPORT_EMAIL}", supportAddress())
      : isAlpcourSku(order.productId)
        ? ALPCOUR_RETURNS_LINE
        : formatOrderReturn(order) || RETURNS_EMAILED,
    productId: order.productId,
  };
}
