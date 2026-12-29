import { appOrigin } from "./server/stripe";

/** Maker and team order links expire 45 days after they are issued. */
export const VENDOR_ORDER_LINK_TTL_MS = 45 * 24 * 60 * 60 * 1000;

export const VENDOR_ORDER_LINK_PATH = "/vendor/order";

export const VENDOR_ORDER_LINK_INVALID = "This link is not valid.";

export const VENDOR_ORDER_LINK_ERRORS = {
  invalid: VENDOR_ORDER_LINK_INVALID,
  carrier: "Name the carrier.",
  tracking: "Add a tracking number made of letters, numbers, and dashes.",
  closed: "This order cannot be updated from this link.",
  shipped: "Tracking is already saved.",
  multi: "This order has more than one vendor.",
  confirm: "This link cannot confirm the order.",
} as const;

export type VendorOrderLinkErrorCode = keyof typeof VENDOR_ORDER_LINK_ERRORS;

export function vendorOrderLinkErrorMessage(code: string | undefined) {
  if (!code) return null;
  if (code in VENDOR_ORDER_LINK_ERRORS) {
    return VENDOR_ORDER_LINK_ERRORS[code as VendorOrderLinkErrorCode];
  }
  return VENDOR_ORDER_LINK_INVALID;
}

/** Public order-link URL. Uses the same origin as receipt links, never the request Host header. */
export function vendorOrderLinkUrl(token: string) {
  return `${appOrigin()}${VENDOR_ORDER_LINK_PATH}?token=${encodeURIComponent(token)}`;
}
