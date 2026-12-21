# Approved copy

Approved by Genie, Oct 26 2026.

## Returns policy

Heading: Returns

The lines below are the returns policy, in order. `{SUPPORT_EMAIL}` is filled from the `SUPPORT_EMAIL` environment variable when the line is read.

| Exact text | Where it is used |
| --- | --- |
| Returns | `src/lib/returns-policy.ts`, rendered as the returns page heading at `src/app/shop/returns/page.tsx` |
| Last updated: November 30, 2026 | `src/lib/policy-dates.ts`, first returns policy line. Re-set to the real deploy date on deploy day. |
| Bought through a partner link? That store handles your return under its own policy, so start it with them. | `src/lib/returns-policy.ts`, rendered at `src/app/shop/returns/page.tsx`, served at `src/app/api/store/settings/route.ts` |
| For an order placed on xvaisle.com: | `src/lib/returns-policy.ts`, rendered at `src/app/shop/returns/page.tsx`, served at `src/app/api/store/settings/route.ts` |
| You can return an item within 14 days of delivery. | `src/lib/returns-policy.ts`, rendered at `src/app/shop/returns/page.tsx`, served at `src/app/api/store/settings/route.ts` |
| Each xvaisle.com order ships from its supplier, and returns go straight back to that supplier. | `src/lib/returns-policy.ts`, rendered at `src/app/shop/returns/page.tsx`, served at `src/app/api/store/settings/route.ts` |
| To start a return, email us at {SUPPORT_EMAIL} with your order number. We'll email you the address to send it to. | `src/lib/returns-policy.ts`, rendered at `src/app/shop/returns/page.tsx`, served at `src/app/api/store/settings/route.ts` |
| You pay return shipping, unless your item arrived damaged, defective or wrong. Then we cover it. | `src/lib/returns-policy.ts`, rendered at `src/app/shop/returns/page.tsx`, served at `src/app/api/store/settings/route.ts` |
| For a damaged or defective item, email us a photo within 7 days of delivery. | `src/lib/returns-policy.ts` `DAMAGE_PHOTO_LINE`, rendered at `src/app/shop/returns/page.tsx` and `src/app/shop/terms/page.tsx`, served at `src/app/api/store/settings/route.ts` |
| Refunds are issued once the supplier receives the item. | `src/lib/returns-policy.ts` `REFUND_LINE`, rendered at `src/app/shop/returns/page.tsx`, served at `src/app/api/store/settings/route.ts` |
| If your order is late and you cancel before it ships, or if we cancel it, we'll send your full refund within 7 working days. It's a refund, not store credit. | `src/lib/returns-policy.ts` `LATE_OR_CANCELLED_REFUND_LINE`, also on the shipping page |

Approved by Genie, Oct 26 2026. Updated Nov 30 2026 with Wordy's legal copy fixes.

## Contact line

Exact text: Bought on xvaisle.com? Email us your order number within 14 days of delivery to start a return.

Defined at `src/lib/reseller-copy.ts`. Chosen for the contact block at `src/components/policy-article.tsx` and rendered there, and on the contact page.

Shown on:

- `src/app/shop/returns/page.tsx:10`
- `src/app/shop/contact/page.tsx:31`
- `src/app/shop/shipping/page.tsx:10`
- `src/app/shop/terms/page.tsx:12`
- `src/app/shop/privacy/page.tsx:13`
- `src/app/shop/how-we-check/page.tsx:10`
- `src/app/shop/reseller/page.tsx:11` and `src/app/shop/reseller/terms/page.tsx:10` when the viewer is not an operator

Approved by Genie, Oct 26 2026. Updated Nov 30 2026 with Wordy's legal copy fixes.

## Damage-photo line

Exact text: For a damaged or defective item, email us a photo within 7 days of delivery.

Defined at `src/lib/returns-policy.ts:6`. It is a returns-policy line at `src/lib/returns-policy.ts:17`. On the reseller pages it is rendered beside the contact line at `src/components/policy-article.tsx:47`, from `src/app/shop/reseller/page.tsx:11` and `src/app/shop/reseller/terms/page.tsx:10`.

Approved by Genie, Oct 26 2026.

## Refund line

Exact text: Refunds are issued once the supplier receives the item.

Defined at `src/lib/returns-policy.ts`. It stays in the returns policy, followed by the late-or-cancelled refund line, rendered at `src/app/shop/returns/page.tsx` and served at `src/app/api/store/settings/route.ts`.

Approved by Genie, Oct 26 2026.

## Sold out

Exact text: Sold out

Sentence case, no punctuation. Defined at `src/lib/sold-out-label.ts:2`. The product button renders it at `src/components/product-buy.tsx:264` when nothing is left. The shop card renders it at `src/components/shop-grid.tsx:59`. The same card line is on aisle picks at `src/components/aisle-picks.tsx:48`. Cart and checkout return it from `src/lib/stock-caps.ts:131` when nothing is left. A quantity above a still-positive shelf is clamped to what remains and does not use this line. That module repeats the words so the production script stays free of local imports.

A sold-out size in the menu is `<Size> (Sold out)`, for example `Clay (Sold out)`. The size name comes first, then a space, then the approved words in parentheses. The option is disabled at `src/components/product-buy.tsx:232`.

Approved by Genie, Oct 27 2026.

## Stock review

Exact text: Review this order before it ships. Payment came in after the stock hold, and the shelf could not cover it.

Defined at `src/lib/order-flags.ts:4`. Shown to an admin on a store order at `src/components/orders-view.tsx:237` when the paid order could not take stock. Shoppers do not see this line.

Approved by Genie, Oct 27 2026.

## Affiliate disclosure

Card text, on all four partner cards: We may earn a commission when you buy through these links.

Longer line kept in config, not shown on the cards: We may earn a commission when you buy through these links, at no extra cost to you.

Defined at `src/config/affiliates.ts`. Each program has its own `disclosure`. The cards use the shorter sentence. It renders under the button only when that link's href is set.

The Amazon aisle line stays "As an Amazon Associate I earn from qualifying purchases." and the aisle label stays "(paid link)". Amazon aisle pages also show the short commission line under that sentence, from the shared aisle template. The same short line is shown on the Home & Gifts Amazon pick grid.

Approved by Genie, Nov 16 2026. Updated Nov 30 2026: the short commission line is also shown on Amazon aisle pages.

## Affiliate spot copy

| Exact text | Where |
| --- | --- |
| Gift a book | Books heading on Home & Gifts, `src/config/affiliates.ts` |
| Tours and things to do | Experiences heading on Tickets & Events, same file |
| See things to do on Viator | Viator link, same file |
| See things to do on GetYourGuide | GetYourGuide link, same file |
| Gift ideas | Gifts heading on the Holiday aisle, same file |
| Browse gifts on Zazzle | Zazzle link, same file |

These strings render only when that program's href is set.

Approved by Genie, Nov 16 2026.

## Anderson return address

Exact text: Returns go back to Anderson Teak's US warehouse. We'll email you the return address when you start a return.

Defined at `src/lib/anderson-teak.ts` as `ANDERSON_RETURNS_NOTE`.

Approved by Genie, Dec 5 2026. Wordy v1.6.

## Anderson returns

At a glance, on the shelf cards for the 12 shipping-included SKUs: Returns on this item must be unassembled and in the original box. You pay return shipping. Because shipping is included, your refund is the full item price, with nothing taken out for delivery.

On each of the 12 Anderson product pages, and on `/aisles/anderson-teak/returns`, the Returns box is these lines, in order, and no other bullet:

1. Returns on this item must be unassembled and in the original box. You pay return shipping. Because shipping is included, your refund is the full item price, with nothing taken out for delivery.
2. Tax is refunded in full.
3. Arrived damaged? Reach out to us and we'll help.
4. Once it's put together or glued, it can't come back.
5. You have 14 days to start a return.
6. Returns go back to Anderson Teak's US warehouse. We'll email you the return address when you start a return.

The sentence "You pay return shipping, and the original delivery cost comes out of your refund." stays in the code for an item whose shipping is not included. The 12 visible Anderson SKUs use the shipping-included line instead.

Defined at `src/lib/anderson-teak.ts` (`ANDERSON_FEE_GLANCE`, `ANDERSON_TAX_REFUND`, `ANDERSON_DAMAGE_LINE`, `ANDERSON_RETURN_WINDOW`, `ANDERSON_RETURNS_NOTE`) and `src/lib/anderson-copy.ts` (`ANDERSON_RETURN_BOX`). The product pages and `/aisles/anderson-teak/returns` both render that list from `src/components/anderson-product.tsx`. The glance line also renders on shelf cards at `src/components/aisle-guide.tsx`.

Approved by Genie, Dec 5 2026. Wordy v1.5, v1.8, and v1.9.

## Locked price

Exact text: Not available yet

Shown in the price slot when an Anderson item has no shipping amount, including when `SHOW_PRICES=1`.

Defined at `src/lib/anderson-copy.ts` as `PRICE_NOT_AVAILABLE`.

Approved by Genie, Dec 5 2026.

## Anderson tracking (no day count)

Shopper order page, only before the order ships (no tracking number, status is not shipped, and it is not delivered): We'll email you tracking as soon as your order ships. Hidden once the order is shipped or delivered.

The 12 /shop Anderson pages: Tracking is emailed as soon as it ships.

Defined at `src/lib/anderson-copy.ts` as `ANDERSON_ORDER_TRACKING` and `ANDERSON_SHOP_TRACKING`. The aisle product pages keep the Delivery estimate block.

Approved by Genie, Dec 5 2026. Wordy v1.7.

## Delivered order with no tracking

On `/shop/order`, when the order is delivered and has no carrier or tracking number, the status line is: Marked as delivered. This order didn't have tracking.

Under it, when `SUPPORT_EMAIL` is set: Haven't got it? Email us at {SUPPORT_EMAIL} and we'll help. The address is the `SUPPORT_EMAIL` value at render time, as a mailto link. If `SUPPORT_EMAIL` is missing, that help line is omitted.

"Tracking is not on this order yet." does not render together with Delivered.

Defined at `src/lib/anderson-copy.ts` as `ORDER_DELIVERED_NO_TRACKING` and `ORDER_DELIVERED_HELP`.

Approved by Genie, Dec 5 2026. Wordy v1.10.

## Delivery problem line

On `/shop/order`, when the order is delivered, not confirmed, and no dispute is open: Another problem with the delivery? Please tell us by [date] using the form below.

[date] is `order.windowEndsAt` (delivered at plus 7 days). The payout rules are unchanged.

Defined in `src/components/buyer-order.tsx`.

Approved by Genie, Dec 5 2026. Wordy v1.11a.

## Damaged delivery line

On `/shop/order`, directly above the delivery problem line, when the order is delivered, not confirmed, and no dispute is open: Arrived damaged? Email a photo to {SUPPORT_EMAIL} by [date].

[date] is `damageWindowEndsAt` (delivered at plus 3 days), formatted the same way as the 7-day line. `{SUPPORT_EMAIL}` is the `SUPPORT_EMAIL` value at render time, as a mailto link. If `SUPPORT_EMAIL` is missing, this line is omitted. The line is not shown before delivery.

Defined at `src/lib/anderson-copy.ts` as `ORDER_DAMAGE_LINE` and rendered in `src/components/buyer-order.tsx`.

Approved by Genie, Dec 5 2026. Wordy v1.12.

## Anderson box note

Exact text: Once it's put together or glued, it can't come back.

Defined at `src/lib/anderson-copy.ts` as `ANDERSON_RETURN_BOX`. The glance line stays as written above.

Approved by Genie, Dec 5 2026. Wordy v1.8.

## Error boundary

Exact text: This page didn't load. Refresh to try again, or go back to the homepage.

The body line in `src/app/error.tsx` and `src/app/global-error.tsx`.

Approved by Genie, Nov 16 2026.
