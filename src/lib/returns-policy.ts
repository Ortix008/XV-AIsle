import { RETURNS_POLICY_LAST_UPDATED } from "./policy-dates";
import { supportAddress } from "./signup-copy";

export const RETURNS_POLICY_HEADING = "Returns";

/** Approved damage-photo line. Reseller contact renders this beside the contact line. */
export const DAMAGE_PHOTO_LINE = "For a damaged or defective item, email us a photo within 7 days of delivery.";

/** Last line of the approved returns policy before the late-or-cancelled refund line. */
export const REFUND_LINE = "Refunds are issued once the supplier receives the item.";

/** Same line as shipping, for a late or cancelled xvaisle.com order. */
export const LATE_OR_CANCELLED_REFUND_LINE =
  "If your order is late and you cancel before it ships, or if we cancel it, we'll send your full refund within 7 working days. It's a refund, not store credit.";

/** Approved returns policy. {SUPPORT_EMAIL} is filled from SUPPORT_EMAIL at read time. */
export const RETURNS_POLICY_LINES = [
  RETURNS_POLICY_LAST_UPDATED,
  "Bought through a partner link? That store handles your return under its own policy, so start it with them.",
  "For an order placed on xvaisle.com:",
  "You can return an item within 14 days of delivery.",
  "Each xvaisle.com order ships from its supplier, and returns go straight back to that supplier.",
  "To start a return, email us at {SUPPORT_EMAIL} with your order number. We'll email you the address to send it to.",
  "You pay return shipping, unless your item arrived damaged, defective or wrong. Then we cover it.",
  DAMAGE_PHOTO_LINE,
  "Some made-to-order or supplier items have their own return or damage rules, shown clearly on that product's page.",
  REFUND_LINE,
  "Elaverix Party Studio items have their own rules, and only damaged or wrong items are covered. Email us a photo at {SUPPORT_EMAIL} with your order number within 24 hours of delivery confirmation. Nothing needs to be mailed back. We'll replace the item, or send a corrected piece if we got the name or age on a topper wrong. If a replacement won't arrive in time, we'll refund you in full.",
  LATE_OR_CANCELLED_REFUND_LINE,
] as const;

export function returnsPolicyLines() {
  const email = supportAddress();
  return RETURNS_POLICY_LINES.map((line) => line.replaceAll("{SUPPORT_EMAIL}", email));
}

export function returnsPolicyText() {
  return [RETURNS_POLICY_HEADING, ...returnsPolicyLines()].join("\n");
}
