import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { OrderCard } from "../components/order-card";
import { OrderDeliveryNote } from "../components/order-delivery-note";
import { ANDERSON_ORDER_TRACKING, ORDER_DELIVERED_NO_TRACKING, ORDER_TRACKING_PENDING } from "./anderson-copy";
import { shippingRowLabel, TRACKING_SHIP } from "./order-facts";

function note(overrides: Partial<Parameters<typeof OrderDeliveryNote>[0]>) {
  const html = renderToStaticMarkup(
    createElement(OrderDeliveryNote, {
      carrier: null,
      trackingNumber: null,
      status: "paid",
      deliveredAt: null,
      buyerConfirmedAt: null,
      buyerDisputeOpen: false,
      supportEmail: "",
      ...overrides,
    }),
  ).replaceAll("&#x27;", "'");
  return html;
}

describe("order page delivery note", () => {
  it("replaces the pending tracking line once an order is delivered without tracking", () => {
    const html = note({ deliveredAt: 1, supportEmail: "help@example.com" });
    assert.equal(html.includes(ORDER_DELIVERED_NO_TRACKING), true);
    assert.equal(html.includes(ORDER_TRACKING_PENDING), false);
    assert.equal(html.includes("Delivered."), false);
    assert.equal(html.includes('href="mailto:help@example.com"'), true);
    assert.equal(html.includes("Haven't got it?"), true);
    assert.equal(html.includes("expected window"), false);
    assert.equal(html.includes("2 days"), false);
  });

  it("omits the help line when SUPPORT_EMAIL is missing", () => {
    const html = note({ deliveredAt: 1, supportEmail: "" });
    assert.equal(html.includes(ORDER_DELIVERED_NO_TRACKING), true);
    assert.equal(html.includes("Haven't got it?"), false);
    assert.equal(html.includes("mailto:"), false);
  });

  it("shows the email-tracking line only before the order ships", () => {
    const waiting = note({});
    assert.equal(waiting.includes(ANDERSON_ORDER_TRACKING), true);
    assert.equal(waiting.includes("Delivered"), false);
    const shipped = note({ status: "shipped" });
    assert.equal(shipped.includes(ANDERSON_ORDER_TRACKING), false);
    assert.equal(shipped.includes(ORDER_TRACKING_PENDING), true);
    const shippedWithNumber = note({ carrier: "UPS", trackingNumber: "1Z", status: "paid" });
    assert.equal(shippedWithNumber.includes(ANDERSON_ORDER_TRACKING), false);
    const delivered = note({ deliveredAt: 1 });
    assert.equal(delivered.includes(ANDERSON_ORDER_TRACKING), false);
    const tracked = note({ carrier: "UPS", trackingNumber: "1Z", status: "shipped", deliveredAt: 1 });
    assert.equal(tracked.includes("UPS · 1Z"), true);
    assert.equal(tracked.includes(" Delivered."), true);
    assert.equal(tracked.includes(ORDER_TRACKING_PENDING), false);
  });
});

describe("order card shipping row", () => {
  const base = { number: "XV-1", title: "Cart", eta: ANDERSON_ORDER_TRACKING };

  it("shows the pre-ship sentence, then drops it once shipped or delivered", async () => {
    const pre = renderToStaticMarkup(createElement(OrderCard, { facts: { ...base, status: "paid" } })).replaceAll("&#x27;", "'");
    assert.equal(pre.includes("Shipping"), true);
    assert.equal(pre.includes(ANDERSON_ORDER_TRACKING), true);

    const shipped = renderToStaticMarkup(
      createElement(OrderCard, { facts: { ...base, status: "shipped", carrier: "UPS", trackingNumber: "1Z" } }),
    ).replaceAll("&#x27;", "'");
    assert.equal(shipped.includes(ANDERSON_ORDER_TRACKING), false);
    assert.equal(shipped.includes(TRACKING_SHIP), false);
    assert.equal(shipped.includes("UPS · 1Z"), true);

    const delivered = renderToStaticMarkup(
      createElement(OrderCard, { facts: { ...base, status: "delivered", deliveredAt: 1 } }),
    ).replaceAll("&#x27;", "'");
    assert.equal(delivered.includes("Shipping"), false);
    assert.equal(delivered.includes(ANDERSON_ORDER_TRACKING), false);
    assert.equal(delivered.includes(TRACKING_SHIP), false);
    assert.equal(shippingRowLabel({ eta: ANDERSON_ORDER_TRACKING, status: "delivered", deliveredAt: 1 }), null);
    const { orderSummary } = await import("./server/order-summary");
    const summary = orderSummary({
      productId: "KC-033",
      number: "XV-1",
      title: "Cart",
      qty: 1,
      amountCents: 100,
      status: "delivered",
      deliveredAt: 1,
      trackingNumber: null,
    } as never);
    assert.equal(summary.eta, null);
  });
});

describe("order page dispute line", () => {
  it("drops the old payout sentence from shopper source", () => {
    function files(dir: string): string[] {
      return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const path = join(dir, entry.name);
        if (entry.isDirectory()) return files(path);
        return entry.name.endsWith(".ts") || entry.name.endsWith(".tsx") ? [path] : [];
      });
    }
    const banned = "the seller can" + " be paid";
    for (const file of files("src")) {
      assert.equal(readFileSync(file, "utf8").includes(banned), false, file);
    }
    const page = readFileSync("src/components/buyer-order.tsx", "utf8");
    assert.equal(page.includes("Problem with the delivery? Please tell us by"), true);
    assert.equal(page.includes("order.windowEndsAt"), true);
  });
});

describe("order page window wording", () => {
  it("has no expected-window or 2-day delivery wording in the order page sources", () => {
    const files = [
      "src/app/shop/order/page.tsx",
      "src/components/buyer-order.tsx",
      "src/components/order-card.tsx",
      "src/components/order-delivery-note.tsx",
    ];
    for (const file of files) {
      const source = readFileSync(file, "utf8");
      assert.equal(source.toLowerCase().includes("expected window"), false, file);
      assert.equal(source.includes("2 days"), false, file);
    }
    const buttons = readFileSync("src/components/buyer-order.tsx", "utf8");
    assert.equal(buttons.includes('className="product-pay"'), true);
    const pay = readFileSync("src/app/globals.css", "utf8");
    assert.equal(pay.includes(".product-pay {\n  width: 100%;\n  min-height: 48px;"), true);
  });
});
