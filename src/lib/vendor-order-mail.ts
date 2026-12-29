/**
 * Render paid-order mail. Team sheets are machine-readable.
 * Personalization newlines are stored as the two characters \n so each value stays on one line.
 * A literal backslash is stored as \\.
 */

import {
  addBusinessDaysSkipping,
  businessDayStamp,
  formatISODate,
  isISODate,
  shipDeadline,
  storeHolidays,
} from "./business-days";
import { teamOrderSubject, type VendorRoute } from "./vendor-routing";

export const UNKNOWN = "Unknown";
export const NONE = "None";

export type VendorMailLine = {
  sku: string;
  title: string;
  qty: number;
  personalization: string | null;
  rush: boolean;
  shipDaysMax: number | null;
  supplierCostUnitCents: number | null;
};

export type VendorMailOrder = {
  number: string;
  paidAt: number | null;
  shipToName: string;
  shipToLine1: string;
  shipToLine2: string;
  shipToCity: string;
  shipToState: string;
  shipToPostal: string;
  shipToCountry: string;
  rush: boolean;
  lines: VendorMailLine[];
};

export type ParsedVendorOrderSheet = {
  orderNumber: string;
  orderDate: string;
  vendor: string;
  orderMethod: string;
  shipBy: string;
  shipToName: string;
  shipToLine1: string;
  shipToLine2: string;
  shipToCity: string;
  shipToState: string;
  shipToPostal: string;
  shipToCountry: string;
  lines: {
    sku: string;
    title: string;
    qty: string;
    personalization: string;
    supplierCostUnitUsd: string;
    supplierCostTotalUsd: string;
  }[];
  supplierCostOrderTotalUsd: string;
  fallbackReason: string;
  sentTo: string;
};

const WEEKEND = new Set([0, 6]);
const NY = "America/New_York";

/** America/New_York calendar date for these order emails. Does not change UTC helpers used elsewhere. */
export function newYorkStamp(ms: number) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: NY,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(ms));
  const year = parts.find((part) => part.type === "year")?.value ?? "";
  const month = parts.find((part) => part.type === "month")?.value ?? "";
  const day = parts.find((part) => part.type === "day")?.value ?? "";
  return `${year}-${month}-${day}`;
}

function addNyBusinessDays(stamp: string, days: number, holidays: ReadonlySet<string>) {
  if (!isISODate(stamp)) return UNKNOWN;
  const [year, month, day] = stamp.split("-").map(Number);
  const cursor = new Date(Date.UTC(year, month - 1, day));
  let left = days;
  if (!Number.isInteger(left) || left < 1) left = 1;
  while (left > 0) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    const next = `${cursor.getUTCFullYear()}-${String(cursor.getUTCMonth() + 1).padStart(2, "0")}-${String(cursor.getUTCDate()).padStart(2, "0")}`;
    if (WEEKEND.has(cursor.getUTCDay())) continue;
    if (holidays.has(next)) continue;
    left -= 1;
  }
  return `${cursor.getUTCFullYear()}-${String(cursor.getUTCMonth() + 1).padStart(2, "0")}-${String(cursor.getUTCDate()).padStart(2, "0")}`;
}

function present(value: string | null | undefined) {
  const text = value ?? "";
  return text.length > 0 ? text : UNKNOWN;
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Keep a sheet value on one line. Newlines become \n. Backslashes become \\. */
export function encodeSheetValue(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/\r\n/g, "\n").replace(/\n/g, "\\n").replace(/\r/g, "\\n");
}

export function decodeSheetValue(value: string) {
  let out = "";
  for (let i = 0; i < value.length; i += 1) {
    const char = value[i];
    if (char !== "\\") {
      out += char;
      continue;
    }
    const next = value[i + 1];
    if (next === "n") {
      out += "\n";
      i += 1;
      continue;
    }
    if (next === "\\") {
      out += "\\";
      i += 1;
      continue;
    }
    out += char;
  }
  return out;
}

function paidStamp(paidAt: number | null) {
  if (paidAt == null || !Number.isFinite(paidAt)) return UNKNOWN;
  return newYorkStamp(paidAt);
}

function paidLabel(paidAt: number | null) {
  const stamp = paidStamp(paidAt);
  return stamp === UNKNOWN ? UNKNOWN : formatISODate(stamp);
}

function shipByStamp(paidAt: number | null, days: number, holidays: ReadonlySet<string>) {
  if (paidAt == null || !Number.isFinite(paidAt)) return UNKNOWN;
  return addNyBusinessDays(newYorkStamp(paidAt), days, holidays);
}

function shipByLabel(paidAt: number | null, days: number, holidays: ReadonlySet<string>) {
  const stamp = shipByStamp(paidAt, days, holidays);
  return stamp === UNKNOWN ? UNKNOWN : formatISODate(stamp);
}

function earlierStamp(left: string, right: string) {
  if (!isISODate(left)) return right;
  if (!isISODate(right)) return left;
  return left < right ? left : right;
}

/** Earliest maker ship-by among the New York 7-day window, the listing deadline, and the shopper delay deadline. */
export function makerShipByStamp(
  paidAt: number | null,
  shipDaysMax: number | null,
  holidays: ReadonlySet<string> = storeHolidays(),
) {
  if (paidAt == null || !Number.isFinite(paidAt)) return UNKNOWN;
  const ny = shipByStamp(paidAt, 7, holidays);
  const listing = businessDayStamp(shipDeadline(paidAt, shipDaysMax));
  const shopper = businessDayStamp(addBusinessDaysSkipping(paidAt, 7, holidays));
  return earlierStamp(earlierStamp(ny, listing), shopper);
}

function makerShipByLabel(paidAt: number | null, lines: VendorMailLine[], holidays: ReadonlySet<string>) {
  if (paidAt == null || !Number.isFinite(paidAt)) return UNKNOWN;
  let stamp = makerShipByStamp(paidAt, lines[0]?.shipDaysMax ?? null, holidays);
  for (const line of lines.slice(1)) {
    stamp = earlierStamp(stamp, makerShipByStamp(paidAt, line.shipDaysMax, holidays));
  }
  return stamp === UNKNOWN ? UNKNOWN : formatISODate(stamp);
}

function usdFromCents(cents: number | null) {
  if (cents == null || !Number.isInteger(cents) || cents <= 0) return UNKNOWN;
  return (cents / 100).toFixed(2);
}

function lineCostTotal(line: VendorMailLine) {
  if (line.supplierCostUnitCents == null || !Number.isInteger(line.supplierCostUnitCents) || line.supplierCostUnitCents <= 0) {
    return null;
  }
  if (!Number.isInteger(line.qty) || line.qty < 1) return null;
  return line.supplierCostUnitCents * line.qty;
}

function personalizationText(value: string | null) {
  if (value == null || value.length === 0) return NONE;
  return value;
}

function shipAddress(order: VendorMailOrder) {
  const parts = [order.shipToLine1, order.shipToLine2, order.shipToCity, order.shipToState, order.shipToPostal, order.shipToCountry]
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
  return parts.length > 0 ? parts.join(", ") : UNKNOWN;
}

function autoSubjectName(lines: VendorMailLine[]) {
  const first = present(lines[0]?.title);
  if (lines.length <= 1) return first;
  return `${first} and ${lines.length - 1} more`;
}

export function autoOrderSubject(orderNumber: string, lines: VendorMailLine[]) {
  return `New XV-AIsle order ${orderNumber}: ${autoSubjectName(lines)}`;
}

function autoLineBlock(order: VendorMailOrder, line: VendorMailLine, shipBy: string, holidays: ReadonlySet<string>) {
  const lines = [
    `- Order number: ${present(order.number)}`,
    `- Order date: ${paidLabel(order.paidAt)}`,
    `- SKU: ${present(line.sku)}`,
    `- Item: ${present(line.title)}`,
    `- Quantity: ${Number.isInteger(line.qty) && line.qty > 0 ? String(line.qty) : UNKNOWN}`,
    `- Personalization (exactly as the shopper typed it): ${personalizationText(line.personalization)}`,
    `- Ship to: ${present(order.shipToName)}, ${shipAddress(order)}`,
    `- Please ship by: ${shipBy} (5 to 7 business days)`,
    `- Rush: ${line.rush || order.rush ? "yes" : "no"}`,
  ];
  if (line.rush || order.rush) {
    const day1 = shipByLabel(order.paidAt, 1, holidays);
    lines.push(
      "",
      `This shopper chose the rush option. Requested rush ship-by: ${day1}. Before we promise any rush date, could you confirm whether you can take this as a rush order, and the date you could ship it by?`,
    );
  }
  return lines.join("\n");
}

export function renderAutoOrderMail(input: {
  vendor: VendorRoute;
  order: VendorMailOrder;
  holidays?: ReadonlySet<string>;
}) {
  const holidays = input.holidays ?? storeHolidays();
  const shipBy = makerShipByLabel(input.order.paidAt, input.order.lines, holidays);
  const blocks = input.order.lines.map((line) => autoLineBlock(input.order, line, shipBy, holidays));
  const hello = input.vendor.greeting === "elaverix" ? "Hi Valerie," : `Hi ${input.vendor.name},`;
  const intro =
    input.vendor.greeting === "elaverix"
      ? "We have a new paid order for Elaverix Party Studio on XV-AIsle. Here are the details:"
      : `We have a new paid order for ${input.vendor.name} on XV-AIsle. Here are the details:`;
  const text = [
    hello,
    "",
    intro,
    "",
    blocks.join("\n\n"),
    "",
    `Could you reply to confirm you received this order and that you can make it by ${shipBy}? When it ships, please reply with the carrier and tracking number so we can email the shopper.`,
    "",
    "Thank you so much,",
    "XV-AIsle",
    "",
  ].join("\n");
  const htmlBlocks = blocks.map((block) => `<p>${escapeHtml(block).replace(/\n/g, "<br>")}</p>`).join("");
  const html = `<p>${escapeHtml(hello)}</p><p>${escapeHtml(intro)}</p>${htmlBlocks}<p>${escapeHtml(
    `Could you reply to confirm you received this order and that you can make it by ${shipBy}? When it ships, please reply with the carrier and tracking number so we can email the shopper.`,
  )}</p><p>Thank you so much,<br>XV-AIsle</p>`;
  return {
    to: input.vendor.to,
    cc: [...input.vendor.cc],
    subject: autoOrderSubject(input.order.number, input.order.lines),
    text,
    html,
  };
}

function sheetPersonalization(value: string | null) {
  if (value == null || value.length === 0) return NONE;
  return encodeSheetValue(value);
}

function sheetField(value: string | null | undefined) {
  return encodeSheetValue(present(value));
}

function line2Field(value: string | null | undefined) {
  const text = (value ?? "").trim();
  return text.length > 0 ? encodeSheetValue(text) : NONE;
}

export type VendorOrderBodyRenderer = (input: {
  vendor: VendorRoute;
  order: VendorMailOrder;
  holidays?: ReadonlySet<string>;
  fallbackReason?: string | null;
  sentTo?: string | null;
}) => string;

export function renderTeamOrderSheet(input: {
  vendor: VendorRoute;
  order: VendorMailOrder;
  holidays?: ReadonlySet<string>;
  fallbackReason?: string | null;
  sentTo?: string | null;
  renderBody?: VendorOrderBodyRenderer;
  audience?: "team" | "supplier";
}) {
  const holidays = input.holidays ?? storeHolidays();
  const windows = input.order.lines
    .map((line) => (line.shipDaysMax && line.shipDaysMax > 0 ? line.shipDaysMax : 7))
    .filter((days) => days > 0);
  const window = windows.length > 0 ? Math.min(...windows) : 7;
  const supplier = input.audience === "supplier";
  const rows = [
    "XVAISLE_ORDER_V1",
    `order_number: ${sheetField(input.order.number)}`,
    `order_date: ${sheetField(paidStamp(input.order.paidAt))}`,
    `vendor: ${sheetField(input.vendor.name)}`,
    `order_method: ${supplier ? "Supplier order" : sheetField(input.vendor.orderMethod)}`,
    `ship_by: ${sheetField(shipByStamp(input.order.paidAt, window, holidays))}`,
    `ship_to_name: ${sheetField(input.order.shipToName)}`,
    `ship_to_line1: ${sheetField(input.order.shipToLine1)}`,
    `ship_to_line2: ${line2Field(input.order.shipToLine2)}`,
    `ship_to_city: ${sheetField(input.order.shipToCity)}`,
    `ship_to_state: ${sheetField(input.order.shipToState)}`,
    `ship_to_postal: ${sheetField(input.order.shipToPostal)}`,
    `ship_to_country: ${sheetField(input.order.shipToCountry)}`,
    `line_count: ${input.order.lines.length}`,
  ];
  let orderTotal = 0;
  let orderCostKnown = input.order.lines.length > 0;
  input.order.lines.forEach((line, index) => {
    const n = index + 1;
    const unit = usdFromCents(line.supplierCostUnitCents);
    const totalCents = lineCostTotal(line);
    const total = usdFromCents(totalCents);
    if (totalCents == null) orderCostKnown = false;
    else orderTotal += totalCents;
    rows.push(
      `line_${n}_sku: ${sheetField(line.sku)}`,
      `line_${n}_title: ${encodeSheetValue(present(line.title))}`,
      `line_${n}_qty: ${Number.isInteger(line.qty) && line.qty > 0 ? String(line.qty) : UNKNOWN}`,
      `line_${n}_personalization: ${sheetPersonalization(line.personalization)}`,
      `line_${n}_supplier_cost_unit_usd: ${encodeSheetValue(unit)}`,
      `line_${n}_supplier_cost_total_usd: ${encodeSheetValue(total)}`,
    );
  });
  rows.push(`supplier_cost_order_total_usd: ${encodeSheetValue(orderCostKnown ? (orderTotal / 100).toFixed(2) : UNKNOWN)}`);
  if (input.fallbackReason) rows.push(`fallback_reason: ${encodeSheetValue(input.fallbackReason)}`);
  if (input.sentTo) rows.push(`sent_to: ${encodeSheetValue(input.sentTo)}`);
  rows.push("END");
  if (!supplier) {
    rows.push("Place this order with the supplier using the order method above.");
  }
  rows.push("");
  const text = supplier && input.renderBody ? input.renderBody(input) : rows.join("\n");
  return {
    to: input.vendor.to,
    cc: [...input.vendor.cc],
    subject: teamOrderSubject(input.order.number, input.vendor.name),
    text,
  };
}

function readField(lines: string[], key: string) {
  const prefix = `${key}: `;
  const row = lines.find((line) => line.startsWith(prefix) || line === `${key}:`);
  if (!row) return "";
  if (row === `${key}:`) return "";
  return row.slice(prefix.length);
}

export function parseTeamOrderSheet(text: string): ParsedVendorOrderSheet {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const start = lines.indexOf("XVAISLE_ORDER_V1");
  const end = lines.indexOf("END");
  if (start < 0 || end < 0 || end <= start) throw new Error("The order sheet is incomplete.");
  const body = lines.slice(start + 1, end);
  const count = Number(readField(body, "line_count"));
  const parsedLines = [];
  for (let n = 1; n <= count; n += 1) {
    parsedLines.push({
      sku: decodeSheetValue(readField(body, `line_${n}_sku`)),
      title: decodeSheetValue(readField(body, `line_${n}_title`)),
      qty: decodeSheetValue(readField(body, `line_${n}_qty`)),
      personalization: decodeSheetValue(readField(body, `line_${n}_personalization`)),
      supplierCostUnitUsd: decodeSheetValue(readField(body, `line_${n}_supplier_cost_unit_usd`)),
      supplierCostTotalUsd: decodeSheetValue(readField(body, `line_${n}_supplier_cost_total_usd`)),
    });
  }
  return {
    orderNumber: decodeSheetValue(readField(body, "order_number")),
    orderDate: decodeSheetValue(readField(body, "order_date")),
    vendor: decodeSheetValue(readField(body, "vendor")),
    orderMethod: decodeSheetValue(readField(body, "order_method")),
    shipBy: decodeSheetValue(readField(body, "ship_by")),
    shipToName: decodeSheetValue(readField(body, "ship_to_name")),
    shipToLine1: decodeSheetValue(readField(body, "ship_to_line1")),
    shipToLine2: decodeSheetValue(readField(body, "ship_to_line2")),
    shipToCity: decodeSheetValue(readField(body, "ship_to_city")),
    shipToState: decodeSheetValue(readField(body, "ship_to_state")),
    shipToPostal: decodeSheetValue(readField(body, "ship_to_postal")),
    shipToCountry: decodeSheetValue(readField(body, "ship_to_country")),
    lines: parsedLines,
    supplierCostOrderTotalUsd: decodeSheetValue(readField(body, "supplier_cost_order_total_usd")),
    fallbackReason: decodeSheetValue(readField(body, "fallback_reason")),
    sentTo: decodeSheetValue(readField(body, "sent_to")),
  };
}

