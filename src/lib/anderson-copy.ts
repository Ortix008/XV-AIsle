/** Shopper and operator sentences with no catalog and no prices. Safe for client components. */

export const TEAK_CARD_CHARGE_LINE = "Secure checkout via Stripe";

export const TEAK_SECURE_CHECKOUT_LINE = TEAK_CARD_CHARGE_LINE;

export const ANDERSON_RETURN_BOX = "Once it's put together or glued, it can't come back.";

export const ANDERSON_RETURN_LATE = "You can start a return within 14 days of delivery.";

export const TEAK_NOT_ORDERABLE = "This item isn't available to order yet.";

/** Shown in the price slot when an Anderson item has no shipping amount. */
export const PRICE_NOT_AVAILABLE = "Not available yet";

/** Shopper order page. Wordy v1.7. No day count. */
export const ANDERSON_ORDER_TRACKING = "We'll email you tracking as soon as your order ships.";

/** Order page when tracking is still missing and the order is not delivered. */
export const ORDER_TRACKING_PENDING = "Tracking is not on this order yet.";

/** Order page, delivered with no tracking. Wordy v1.10. {SUPPORT_EMAIL} is filled at render time. */
export const ORDER_DELIVERED_NO_TRACKING = "Marked as delivered. This order didn't have tracking.";

export const ORDER_DELIVERED_HELP = "Haven't got it? Email us at {SUPPORT_EMAIL} and we'll help.";

/** Delivered order, above the delivery-problem line. Wordy v1.12. {SUPPORT_EMAIL} and {DATE} are filled at render time. */
export const ORDER_DAMAGE_LINE = "Arrived damaged? Email a photo to {SUPPORT_EMAIL} by {DATE}.";

/** The 12 /shop Anderson pages. Wordy v1.7. No day count. */
export const ANDERSON_SHOP_TRACKING = "Tracking is emailed as soon as it ships.";
