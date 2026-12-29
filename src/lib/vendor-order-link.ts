import { publicSiteUrl } from "./config/env";

/** Maker and team order links expire 45 days after they are issued. */
export const VENDOR_ORDER_LINK_TTL_MS = 45 * 24 * 60 * 60 * 1000;

export const VENDOR_ORDER_LINK_PATH = "/vendor/order";

export const VENDOR_ORDER_LINK_INVALID = "This link is not valid.";

/** Public order-link URL. Uses the configured public site URL, never the request Host header. */
export function vendorOrderLinkUrl(token: string) {
  return `${publicSiteUrl()}${VENDOR_ORDER_LINK_PATH}?token=${encodeURIComponent(token)}`;
}
