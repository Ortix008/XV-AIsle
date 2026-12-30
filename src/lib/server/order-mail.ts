import { formatISODate } from "../business-days";
import { SHARE_LABEL } from "../share-label";
import { receiptShipWindow, SHOPPER_PLACE, usSupplierConfirmed } from "../order-facts";
import { SAMPLE_ORDER_NUMBER, sampleReceiptFacts } from "../sample-shelf";
import { publicSiteUrl } from "../config/env";
import { buyerShareHref } from "../x-share";
import { orderChargeCents } from "../order-total";
import { dollars } from "./fees";
import { sendMail } from "./mail";
import { receiptSupportLine } from "../signup-copy";
import { appOrigin } from "./stripe";

export const RECEIPT_TEST_MODE_LINE = "This is a test order. You weren't charged, and nothing will ship.";
const RECEIPT_PAID_UP_LINE = "You're all paid up. The supplier who has your item will pack it up and send it your way.";

function stripeKeyIsSkTest() {
  return (process.env.STRIPE_SECRET_KEY?.trim() ?? "").startsWith("sk_test");
}

export type OutboundMail = {
  to: string;
  subject: string;
  text: string;
  html?: string;
};

function deskUrl() {
  return `${appOrigin()}/orders`;
}

export function receiptUrl(token: string) {
  return `${appOrigin()}/shop/order?token=${encodeURIComponent(token)}`;
}

export function delayRefundUrl(token: string) {
  return `${appOrigin()}/shop/order?delay=${encodeURIComponent(token)}`;
}

export function trackingUrl(carrier: string, tracking: string) {
  const name = carrier.trim().toLowerCase();
  const encoded = encodeURIComponent(tracking.trim());
  if (name.includes("ups")) return `https://www.ups.com/track?tracknum=${encoded}`;
  if (name.includes("usps") || name.includes("postal")) return `https://tools.usps.com/go/TrackConfirmAction?tLabels=${encoded}`;
  if (name.includes("fedex")) return `https://www.fedex.com/fedextrack/?trknbr=${encoded}`;
  if (name.includes("dhl")) return `https://www.dhl.com/us-en/home/tracking.html?tracking-id=${encoded}`;
  return null;
}

export type ReceiptFacts = {
  number: string;
  title: string;
  qty: number;
  amountCents?: number | null;
  taxCents?: number | null;
  rushCents?: number | null;
  personalization?: string | null;
  rush?: boolean | null;
  taxLabel?: string | null;
  shipsFrom?: string | null;
  eta?: string | null;
  shipDaysMin?: number;
  shipDaysMax?: number;
  supplierName?: string | null;
  supplierUsConfirmed?: boolean | null;
  receiptUrl: string;
  returnAddress?: string | null;
  shareUrl?: string | null;
};

function shippingWindow(input: ReceiptFacts) {
  const custom = input.eta?.trim() ?? "";
  if (custom) return custom;
  return receiptShipWindow(input.shipDaysMin, input.shipDaysMax, input);
}

/** The place sentence needs a confirmed supplier in the US. The city stays off the email. */
function visibleShipsFrom(input: ReceiptFacts) {
  if (!usSupplierConfirmed(input)) return "";
  return SHOPPER_PLACE;
}

function confirmedReturnAddress(address: string | null | undefined) {
  const place = address?.trim() ?? "";
  return place || null;
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function receiptText(input: ReceiptFacts) {
  const eta = shippingWindow(input);
  const returns = confirmedReturnAddress(input.returnAddress);
  const lines = [`Thanks for your order! Your order number is ${input.number}.`, "", input.title, `Qty ${input.qty}`];
  if (input.personalization) lines.push(`Personalization: ${input.personalization}`);
  if (input.rush != null) lines.push(`Rush: ${input.rush ? "YES" : "no"}`);
  if (input.amountCents != null) {
    const tax = input.taxCents ?? 0;
    const rushCents = input.rushCents ?? 0;
    if (tax > 0) {
      lines.push(`Item: ${dollars(input.amountCents)}`);
      lines.push(`Tax: ${dollars(tax)}${input.taxLabel ? ` · ${input.taxLabel}` : ""}`);
    }
    if (rushCents > 0) lines.push(`Rush order: ${dollars(rushCents)}`);
    lines.push(`Paid: ${dollars(orderChargeCents(input.amountCents, input.taxCents, rushCents))}`);
  }
  const shipsFrom = visibleShipsFrom(input);
  if (shipsFrom) lines.push(shipsFrom);
  lines.push(`Shipping: ${eta}`);
  if (returns) lines.push("", "Need to send it back? Returns go to:", returns);
  lines.push("", `Returns policy: ${appOrigin()}/returns`);
  lines.push("", `See your receipt: ${input.receiptUrl}`);
  if (input.shareUrl) lines.push(`${SHARE_LABEL}: ${input.shareUrl}`);
  lines.push("", receiptSupportLine());
  if (stripeKeyIsSkTest()) lines.push(RECEIPT_TEST_MODE_LINE);
  lines.push("");
  return lines.join("\n");
}

const EMAIL_SANS = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";

function htmlPlace(sentence: string) {
  return `<tr>
    <td colspan="2" bgcolor="#15181c" style="padding:8px 0;color:#f4f1ea;font-family:${EMAIL_SANS};font-size:16px;line-height:1.5;">${escapeHtml(sentence)}</td>
  </tr>`;
}

function htmlRow(label: string, value: string) {
  return `<tr>
    <td bgcolor="#15181c" style="padding:8px 0;color:#b7b1a8;font-family:${EMAIL_SANS};font-size:14px;line-height:1.5;">${escapeHtml(label)}</td>
    <td bgcolor="#15181c" style="padding:8px 0 8px 16px;color:#f4f1ea;font-family:${EMAIL_SANS};font-size:16px;line-height:1.5;">${escapeHtml(value)}</td>
  </tr>`;
}

/** Table button with a pill radius. Outlook gets a VML roundrect; other clients get the link. */
function buttonPaint(kind: "primary" | "outline") {
  switch (kind) {
    case "primary":
      return { bg: "#3ddc84", color: "#04140a", border: "#3ddc84" };
    case "outline":
      return { bg: "#15181c", color: "#f4f1ea", border: "#23272d" };
    default: {
      const _never: never = kind;
      return _never;
    }
  }
}

function emailButton(input: { href: string; label: string; kind: "primary" | "outline" }) {
  const paint = buttonPaint(input.kind);
  const bg = paint.bg;
  const color = paint.color;
  const border = paint.border;
  const href = escapeHtml(input.href);
  const label = escapeHtml(input.label);
  return `<table role="presentation" class="btn-table" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;">
    <tr>
      <td align="center" bgcolor="${bg}" style="border-radius:999px;background-color:${bg};border:1px solid ${border};">
        <!--[if mso]>
        <v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="${href}" style="height:46px;v-text-anchor:middle;width:220px;" arcsize="50%" strokecolor="${border}" strokeweight="1px" fillcolor="${bg}">
          <w:anchorlock/>
          <center style="color:${color};font-family:${EMAIL_SANS};font-size:15px;font-weight:bold;">${label}</center>
        </v:roundrect>
        <![endif]-->
        <!--[if !mso]><!-->
        <a class="btn-link" href="${href}" style="display:inline-block;padding:14px 22px;font-family:${EMAIL_SANS};font-size:15px;font-weight:700;line-height:1;color:${color};text-decoration:none;border-radius:999px;">${label}</a>
        <!--<![endif]-->
      </td>
    </tr>
  </table>`;
}

function receiptNoteRows() {
  const notes = [receiptSupportLine()];
  if (stripeKeyIsSkTest()) notes.push(RECEIPT_TEST_MODE_LINE);
  return notes
    .map(
      (line) =>
        `<tr><td bgcolor="#15181c" style="padding:16px 28px 0;background-color:#15181c;color:#f4f1ea;font-family:${EMAIL_SANS};font-size:15px;line-height:1.5;">${escapeHtml(line)}</td></tr>`,
    )
    .join("");
}

function actionRow(input: { receiptUrl: string; shareUrl?: string | null }) {
  const receipt = emailButton({ href: input.receiptUrl, label: "See your receipt:", kind: "outline" });
  const share = input.shareUrl
    ? `<td class="btn-stack" valign="top" style="padding:0;font-family:${EMAIL_SANS};">${emailButton({ href: input.shareUrl, label: SHARE_LABEL, kind: "primary" })}</td>
        <td class="btn-gap" width="12" style="width:12px;font-size:0;line-height:0;font-family:${EMAIL_SANS};">&nbsp;</td>`
    : "";
  return `<tr><td bgcolor="#15181c" style="padding:22px 28px 0;background-color:#15181c;color:#f4f1ea;font-family:${EMAIL_SANS};">
    <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
      ${share}
      <td class="btn-stack" valign="top" style="padding:0;font-family:${EMAIL_SANS};">${receipt}</td>
    </tr></table>
  </td></tr>`;
}

/** Email-safe receipt. Inline styles, tables, dark background, light text, no script. */
export function receiptHtml(input: ReceiptFacts) {
  const eta = shippingWindow(input);
  const shipsFrom = visibleShipsFrom(input);
  const returns = confirmedReturnAddress(input.returnAddress);
  const rows = [
    htmlPlace(input.title),
    htmlRow("Qty", String(input.qty)),
    input.personalization ? htmlRow("Personalization", input.personalization) : "",
    input.rush != null ? htmlRow("Rush", input.rush ? "YES" : "no") : "",
    input.amountCents != null && (input.taxCents ?? 0) > 0 ? htmlRow("Item", dollars(input.amountCents)) : "",
    input.taxCents != null && input.taxCents > 0
      ? htmlRow("Tax", `${dollars(input.taxCents)}${input.taxLabel ? ` · ${input.taxLabel}` : ""}`)
      : "",
    (input.rushCents ?? 0) > 0 ? htmlRow("Rush order", dollars(input.rushCents ?? 0)) : "",
    input.amountCents != null
      ? htmlRow("Paid", dollars(orderChargeCents(input.amountCents, input.taxCents, input.rushCents)))
      : "",
    shipsFrom ? htmlPlace(shipsFrom) : "",
    htmlRow("Shipping", eta),
  ].join("");
  const returnsBlock = returns
    ? `<tr><td bgcolor="#15181c" style="padding:18px 28px 0;background-color:#15181c;color:#b7b1a8;font-family:${EMAIL_SANS};font-size:13px;letter-spacing:0.08em;">RETURNS</td></tr>
<tr><td bgcolor="#15181c" style="padding:6px 28px 0;background-color:#15181c;color:#f4f1ea;font-family:${EMAIL_SANS};font-size:15px;line-height:1.5;">Need to send it back? Returns go to:<br>${escapeHtml(returns).replace(/\n/g, "<br>")}</td></tr>`
    : "";
  const policyBlock = `<tr><td bgcolor="#15181c" style="padding:16px 28px 0;background-color:#15181c;color:#f4f1ea;font-family:${EMAIL_SANS};font-size:15px;line-height:1.5;"><a href="${escapeHtml(`${appOrigin()}/returns`)}" style="color:#f4f1ea;">Returns policy</a></td></tr>`;
  const logo = `${appOrigin()}/brand/logo-official-xo.png`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark">
<title>Order ${escapeHtml(input.number)} received</title>
<style>
  @media only screen and (max-width:480px) {
    .btn-stack { display:block !important; width:100% !important; }
    .btn-gap { display:block !important; width:100% !important; height:12px !important; line-height:12px !important; }
    .btn-table { width:100% !important; }
    .btn-link { display:block !important; }
  }
</style>
</head>
<body bgcolor="#07080a" style="margin:0;padding:0;background-color:#07080a;color:#f4f1ea;font-family:${EMAIL_SANS};">
<table role="presentation" width="100%" bgcolor="#07080a" cellpadding="0" cellspacing="0" style="background-color:#07080a;color:#f4f1ea;font-family:${EMAIL_SANS};">
<tr><td align="center" bgcolor="#07080a" style="padding:28px 16px;background-color:#07080a;color:#f4f1ea;font-family:${EMAIL_SANS};">
<table role="presentation" width="560" bgcolor="#15181c" cellpadding="0" cellspacing="0" style="width:100%;max-width:560px;background-color:#15181c;color:#f4f1ea;font-family:${EMAIL_SANS};">
<tr><td bgcolor="#15181c" style="padding:24px 28px 16px;background-color:#15181c;color:#f4f1ea;font-family:${EMAIL_SANS};">
<img src="${escapeHtml(logo)}" alt="XV-AISLE" width="32" height="32" style="display:block;width:32px;height:32px;border:0;outline:none;text-decoration:none;">
</td></tr>
<tr><td bgcolor="#07080a" style="height:8px;background-color:#3ddc84;color:#f4f1ea;font-family:${EMAIL_SANS};font-size:0;line-height:0;">&nbsp;</td></tr>
<tr><td bgcolor="#15181c" style="padding:28px 28px 8px;background-color:#15181c;color:#3ddc84;font-family:${EMAIL_SANS};font-size:12px;letter-spacing:0.16em;">ORDER ${escapeHtml(input.number)}</td></tr>
<tr><td bgcolor="#15181c" style="padding:0 28px 8px;background-color:#15181c;color:#f4f1ea;font-family:${EMAIL_SANS};font-size:28px;line-height:1.2;">Your order is in.</td></tr>
${stripeKeyIsSkTest() ? "" : `<tr><td bgcolor="#15181c" style="padding:0 28px 18px;background-color:#15181c;color:#b7b1a8;font-family:${EMAIL_SANS};font-size:15px;line-height:1.5;">${RECEIPT_PAID_UP_LINE}</td></tr>`}
<tr><td bgcolor="#15181c" style="padding:0 28px;background-color:#15181c;color:#f4f1ea;font-family:${EMAIL_SANS};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows}</table>
</td></tr>
${returnsBlock}
${policyBlock}
${actionRow({ receiptUrl: input.receiptUrl, shareUrl: input.shareUrl })}
${receiptNoteRows()}
<tr><td bgcolor="#15181c" style="padding:0 28px 28px;background-color:#15181c;color:#f4f1ea;font-family:${EMAIL_SANS};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:22px;"><tr>
<td bgcolor="#3ddc84" width="25%" style="height:4px;background-color:#3ddc84;font-family:${EMAIL_SANS};font-size:0;line-height:0;">&nbsp;</td>
<td bgcolor="#e7c27a" width="25%" style="height:4px;background-color:#e7c27a;font-family:${EMAIL_SANS};font-size:0;line-height:0;">&nbsp;</td>
<td bgcolor="#e3b4c4" width="25%" style="height:4px;background-color:#e3b4c4;font-family:${EMAIL_SANS};font-size:0;line-height:0;">&nbsp;</td>
<td bgcolor="#7ddec4" width="25%" style="height:4px;background-color:#7ddec4;font-family:${EMAIL_SANS};font-size:0;line-height:0;">&nbsp;</td>
</tr></table>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

export function sampleReceiptHtml() {
  const sample = sampleReceiptFacts();
  const productUrl = `${publicSiteUrl()}/shop/${sample.productId}`;
  return receiptHtml({
    number: SAMPLE_ORDER_NUMBER,
    title: sample.title,
    qty: 1,
    amountCents: sample.amountCents,
    shipDaysMin: sample.shipDaysMin,
    shipDaysMax: sample.shipDaysMax,
    receiptUrl: "https://xvaisle.com/shop/order?token=sample",
    returnAddress: sample.returnAddress,
    shareUrl: buyerShareHref({ title: sample.title, productUrl }),
  });
}

export function shippedText(input: {
  number: string;
  title: string;
  carrier: string;
  tracking: string;
  receiptUrl: string;
}) {
  const link = trackingUrl(input.carrier, input.tracking);
  const lines = [
    `Good news, your order ${input.number} is on its way!`,
    "",
    input.title,
    `Carrier: ${input.carrier}`,
    `Tracking: ${input.tracking}`,
  ];
  if (link) lines.push(`Track your package: ${link}`);
  lines.push("", `Your receipt: ${input.receiptUrl}`, "");
  return lines.join("\n");
}

export type OpsAlertKind = "new" | "reminder" | "email-copy" | "amount-mismatch";

/** Ops alerts never receive a street, city, region, or postal code. */
export function opsAlertText(input: {
  kind: OpsAlertKind;
  number: string;
  title: string;
  sku: string;
  qty: number;
  supplierOrderUrl: string | null;
  expectedCents?: number | null;
  paidCents?: number | null;
  alreadyPaid?: boolean;
  personalization?: string | null;
  rush?: boolean | null;
}) {
  const kind = input.kind;
  let intro: string;
  switch (kind) {
    case "reminder":
      intro = `Order ${input.number} is still not placed with the supplier. It has been waiting more than 24 hours.`;
      break;
    case "email-copy":
      intro = `Order ${input.number} was emailed to the brand.`;
      break;
    case "new":
      intro = `New paid order ${input.number} to place.`;
      break;
    case "amount-mismatch":
      intro = `Paid amount for order ${input.number} does not match the order. Expected ${input.expectedCents ?? "unknown"} cents, Stripe reported ${input.paidCents ?? "unknown"} cents. ${input.alreadyPaid ? "The order was already paid; no change made." : "The order was not marked paid."}`;
      break;
    default: {
      const _never: never = kind;
      return _never;
    }
  }
  return [
    intro,
    "",
    `Product: ${input.title}`,
    `SKU: ${input.sku}`,
    `Qty: ${input.qty}`,
    input.personalization ? `Personalization: ${input.personalization}` : null,
    input.rush != null ? `Rush: ${input.rush ? "YES" : "no"}` : null,
    input.supplierOrderUrl ? `Supplier link: ${input.supplierOrderUrl}` : "Supplier link: not on the listing.",
    `Desk: ${deskUrl()}`,
    "",
  ]
    .filter((line) => line != null)
    .join("\n");
}

export function brandOrderText(input: {
  number: string;
  sku: string;
  title: string;
  qty: number;
  shipTo: {
    name: string;
    email: string;
    line1: string;
    city: string;
    region: string;
    postal: string;
    country: string;
  };
  personalization?: string | null;
  rush?: boolean | null;
}) {
  const ship = input.shipTo;
  return [
    `Please ship order ${input.number}.`,
    "",
    `SKU: ${input.sku}`,
    `Product: ${input.title}`,
    `Qty: ${input.qty}`,
    input.personalization ? `Personalization: ${input.personalization}` : null,
    input.rush != null ? `Rush: ${input.rush ? "YES" : "no"}` : null,
    "",
    "Ship to:",
    ship.name,
    ship.line1,
    `${ship.city}, ${ship.region} ${ship.postal}`,
    ship.country,
    ship.email,
    "",
  ].join("\n");
}

/** Buyer mail after the promised ship window with no shipment. No invented ship date. */
export function unshippedDelayText(input: { number: string; title: string; orderUrl: string; businessDays?: number }) {
  const days = input.businessDays === 3 ? 3 : 7;
  return [
    `We're sorry, your order ${input.number} hasn't shipped yet, and it's been ${days} business days.`,
    "",
    input.title,
    "",
    "You're welcome to wait, or you can cancel for a full refund. It's your call.",
    "",
    `Your order: ${input.orderUrl}`,
    "",
  ].join("\n");
}

export function delayNoticeText(input: {
  number: string;
  title: string;
  expectedOn: string;
  refundUrl: string;
  receiptUrl: string;
}) {
  return [
    `We're sorry, your order ${input.number} is taking longer than we expected.`,
    "",
    input.title,
    `It should now ship by ${formatISODate(input.expectedOn)}.`,
    "",
    "If you'd rather not wait, you can get a full refund instead.",
    "",
    `Request a refund: ${input.refundUrl}`,
    `See your receipt: ${input.receiptUrl}`,
    "",
  ].join("\n");
}

function opsAddress() {
  return process.env.ORDER_ALERT_EMAIL?.trim() ?? "";
}

async function deliver(message: OutboundMail) {
  if (!message.to.trim()) {
    console.info(`Mail not sent (no address): ${message.subject}`);
    return { sent: false as const };
  }
  try {
    return await sendMail(message);
  } catch {
    return { sent: false as const };
  }
}

export async function sendCustomerReceipt(input: {
  to: string;
  number: string;
  title: string;
  qty: number;
  amountCents?: number | null;
  taxCents?: number | null;
  rushCents?: number | null;
  personalization?: string | null;
  rush?: boolean | null;
  taxLabel?: string | null;
  shipsFrom?: string | null;
  eta?: string | null;
  shipDaysMin: number;
  shipDaysMax: number;
  supplierName?: string | null;
  supplierUsConfirmed?: boolean | null;
  token: string;
  productId?: string | null;
  returnAddress?: string | null;
  orderId?: string;
}) {
  const link = receiptUrl(input.token);
  const shareUrl = input.productId
    ? buyerShareHref({ title: input.title, productUrl: `${publicSiteUrl()}/shop/${input.productId}` })
    : null;
  const facts: ReceiptFacts = { ...input, receiptUrl: link, shareUrl };
  const result = await deliver({
    to: input.to,
    subject: `Thanks! We've got your XV-AIsle order (${input.number})`,
    text: receiptText(facts),
    html: receiptHtml(facts),
  });
  if (input.orderId) {
    const { enrollShopperMailRetry, clearShopperMailRetry } = await import("./order-mail-retry");
    if (result.sent) clearShopperMailRetry(input.orderId, "receipt");
    else enrollShopperMailRetry(input.orderId, "receipt", input.to);
  }
  return result;
}

export async function sendShippedMail(input: {
  to: string;
  number: string;
  title: string;
  carrier: string;
  tracking: string;
  token: string;
  orderId?: string;
}) {
  const result = await deliver({
    to: input.to,
    subject: `Good news, your order ${input.number} is on its way!`,
    text: shippedText({ ...input, receiptUrl: receiptUrl(input.token) }),
  });
  if (input.orderId) {
    const { enrollShopperMailRetry, clearShopperMailRetry } = await import("./order-mail-retry");
    if (result.sent) clearShopperMailRetry(input.orderId, "shipped");
    else enrollShopperMailRetry(input.orderId, "shipped", input.to);
  }
  return result;
}

export async function sendOpsAlert(input: {
  kind: OpsAlertKind;
  number: string;
  title: string;
  sku: string;
  qty: number;
  supplierOrderUrl: string | null;
  expectedCents?: number | null;
  paidCents?: number | null;
  alreadyPaid?: boolean;
  personalization?: string | null;
  rush?: boolean | null;
  orderId?: string;
}) {
  const subject =
    input.kind === "reminder"
      ? `Order ${input.number} still needs placing`
      : input.kind === "email-copy"
        ? `Order ${input.number} was sent to the brand`
        : input.kind === "amount-mismatch"
          ? `Paid amount does not match order ${input.number}`
          : `New paid order ${input.number}`;
  const result = await deliver({
    to: opsAddress(),
    subject,
    text: opsAlertText(input),
  });
  if (input.orderId) {
    const { enrollShopperMailRetry, clearShopperMailRetry } = await import("./order-mail-retry");
    if (result.sent) clearShopperMailRetry(input.orderId, `ops:${input.kind}`);
    else {
      enrollShopperMailRetry(input.orderId, `ops:${input.kind}`, opsAddress(), {
        expectedCents: input.expectedCents,
        paidCents: input.paidCents,
        alreadyPaid: input.alreadyPaid,
        title: input.title,
        supplierOrderUrl: input.supplierOrderUrl,
      });
    }
  }
  return result;
}

export async function sendBrandOrder(input: {
  to: string;
  number: string;
  sku: string;
  title: string;
  qty: number;
  shipTo: {
    name: string;
    email: string;
    line1: string;
    city: string;
    region: string;
    postal: string;
    country: string;
  };
  personalization?: string | null;
  rush?: boolean | null;
}) {
  return deliver({
    to: input.to,
    subject: `Order ${input.number} to ship`,
    text: brandOrderText(input),
  });
}

export async function sendUnshippedDelayMail(input: {
  to: string;
  number: string;
  title: string;
  refundToken: string;
  businessDays?: number;
}) {
  return deliver({
    to: input.to,
    subject: `An update on your order ${input.number}`,
    text: unshippedDelayText({
      number: input.number,
      title: input.title,
      orderUrl: delayRefundUrl(input.refundToken),
      businessDays: input.businessDays,
    }),
  });
}

export async function sendDelayNoticeMail(input: {
  to: string;
  number: string;
  title: string;
  expectedOn: string;
  refundToken: string;
  receiptToken: string;
}) {
  return deliver({
    to: input.to,
    subject: `Your order ${input.number} is running late`,
    text: delayNoticeText({
      number: input.number,
      title: input.title,
      expectedOn: input.expectedOn,
      refundUrl: delayRefundUrl(input.refundToken),
      receiptUrl: receiptUrl(input.receiptToken),
    }),
  });
}
