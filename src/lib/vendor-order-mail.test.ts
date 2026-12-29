import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { COMPANY_EMAIL } from "./company";
import { orderChargeCents } from "./order-total";
import {
  parseTeamOrderSheet,
  renderTeamOrderSheet,
} from "./vendor-order-mail";
import {
  AUTO_SUPPLIER_MAX_COST_CENTS,
  DEFAULT_VENDOR_ROUTES,
  TEAM_ORDER_SENT_SUBJECT,
  TEAM_ORDER_SUBJECT,
  evaluateAutoSupplier,
  matchVendor,
  setVendorRoutesForTest,
  teamOrderSentSubject,
  teamOrderSubject,
  type VendorRoute,
} from "./vendor-routing";

process.env.DATABASE_PATH = join(mkdtempSync(join(tmpdir(), "xvaisle-vendor-mail-")), "store.sqlite");

const SHIP = {
  name: "Ada Buyer",
  email: "ada@example.com",
  line1: "1 Example Street",
  city: "Atlanta",
  region: "GA",
  postal: "30303",
  country: "United States",
};

function andersonAuto(email: string): VendorRoute {
  const base = DEFAULT_VENDOR_ROUTES.find((route) => route.id === "anderson-teak");
  if (!base) throw new Error("Anderson Teak route missing");
  return {
    ...base,
    mode: "auto_supplier",
    supplierOrderEmail: email,
    supplierCc: [],
  };
}

function routesWithAnderson(email: string) {
  return DEFAULT_VENDOR_ROUTES.map((route) => (route.id === "anderson-teak" ? andersonAuto(email) : route));
}

test("default config keeps Elaverix on auto and sets no vendor to auto_supplier", () => {
  assert.equal(
    DEFAULT_VENDOR_ROUTES.filter((route) => route.mode === "auto_supplier").length,
    0,
  );
  assert.equal(DEFAULT_VENDOR_ROUTES.find((route) => route.id === "elaverix")?.mode, "auto");
  for (const route of DEFAULT_VENDOR_ROUTES) {
    if (route.id === "elaverix") continue;
    assert.equal(route.mode, "team");
  }
  assert.equal(TEAM_ORDER_SUBJECT, "[XV-AIsle ORDER] {order_number} {vendor_name}");
  assert.equal(TEAM_ORDER_SENT_SUBJECT, "[XV-AIsle ORDER SENT] {order_number} {vendor_name}");
  assert.equal(AUTO_SUPPLIER_MAX_COST_CENTS, 40000);
});

test("MakerPrintLab matches nothing and unmatched SKUs stay Unassigned", () => {
  const maker = DEFAULT_VENDOR_ROUTES.find((route) => route.id === "makerprintlab");
  assert.ok(maker);
  assert.equal(maker?.skus.length, 0);
  assert.equal(maker?.skuPrefixes.length, 0);
  assert.equal(maker?.supplierNames.length, 0);
  assert.equal(matchVendor({ sku: "MPL-1", supplierName: "MakerPrintLab" }).id, "unassigned");
  assert.equal(matchVendor({ sku: "ZZ-NONE" }).name, "Unassigned");
  assert.equal(matchVendor({ sku: "KC-033" }).id, "anderson-teak");
  assert.equal(matchVendor({ sku: "EL-HC-CAKE" }).id, "elaverix");
  assert.equal(matchVendor({ sku: "AD-CP36" }).id, "american-dog");
});

test("team sheet parser round-trips escaped personalization", () => {
  const vendor = DEFAULT_VENDOR_ROUTES.find((route) => route.id === "anderson-teak");
  assert.ok(vendor);
  if (!vendor) return;
  const sheet = renderTeamOrderSheet({
    vendor,
    order: {
      number: "XV-9",
      paidAt: Date.UTC(2026, 11, 29),
      shipToName: "Ada Buyer",
      shipToLine1: "1 Example Street",
      shipToLine2: "",
      shipToCity: "Atlanta",
      shipToState: "GA",
      shipToPostal: "30303",
      shipToCountry: "United States",
      rush: false,
      lines: [
        {
          sku: "KC-033",
          title: "Kuta chair",
          qty: 1,
          personalization: "Line one\nLine two",
          rush: false,
          shipDaysMax: 7,
          supplierCostUnitCents: null,
        },
      ],
    },
  });
  assert.equal(sheet.subject, teamOrderSubject("XV-9", "Anderson Teak"));
  assert.equal(sheet.text.startsWith("XVAISLE_ORDER_V1\n"), true);
  assert.match(sheet.text, /line_1_personalization: Line one\\nLine two/);
  assert.match(sheet.text, /line_1_supplier_cost_unit_usd: Unknown/);
  const parsed = parseTeamOrderSheet(sheet.text);
  assert.equal(parsed.orderNumber, "XV-9");
  assert.equal(parsed.lines[0]?.personalization, "Line one\nLine two");
  assert.equal(parsed.shipToLine2, "Unknown");
});

test("auto_supplier guardrails name the first failing reason", () => {
  const base = {
    paymentStatus: "paid",
    orderPaid: true,
    testMode: false,
    supplierOrderEmail: "orders@supplier.example",
    orderHasUnassignedSku: false,
    lines: [{ supplierCostCents: 20000, supplierShippingCents: 500, paidCents: 35400 }],
  };
  assert.deepEqual(evaluateAutoSupplier(base), { ok: true });
  assert.deepEqual(evaluateAutoSupplier({ ...base, paymentStatus: "unpaid" }), { ok: false, reason: "not_paid" });
  assert.deepEqual(evaluateAutoSupplier({ ...base, testMode: true }), { ok: false, reason: "test_mode" });
  assert.deepEqual(evaluateAutoSupplier({ ...base, supplierOrderEmail: "" }), {
    ok: false,
    reason: "missing_supplier_email",
  });
  assert.deepEqual(evaluateAutoSupplier({ ...base, orderHasUnassignedSku: true }), {
    ok: false,
    reason: "unassigned_sku",
  });
  assert.deepEqual(
    evaluateAutoSupplier({
      ...base,
      lines: [{ supplierCostCents: null, supplierShippingCents: 500, paidCents: 35400 }],
    }),
    { ok: false, reason: "cost_unknown" },
  );
  assert.deepEqual(
    evaluateAutoSupplier({
      ...base,
      lines: [{ supplierCostCents: 20000, supplierShippingCents: null, paidCents: 35400 }],
    }),
    { ok: false, reason: "cost_unknown" },
  );
  assert.deepEqual(
    evaluateAutoSupplier({
      ...base,
      lines: [{ supplierCostCents: 30000, supplierShippingCents: 5400, paidCents: 35400 }],
    }),
    { ok: false, reason: "cost_not_below_paid" },
  );
  assert.deepEqual(
    evaluateAutoSupplier({
      ...base,
      lines: [{ supplierCostCents: 40000, supplierShippingCents: 0, paidCents: 70800 }],
    }),
    { ok: true },
  );
  assert.deepEqual(
    evaluateAutoSupplier({
      ...base,
      lines: [{ supplierCostCents: 40001, supplierShippingCents: 0, paidCents: 70800 }],
    }),
    { ok: false, reason: "cost_over_limit" },
  );
});

async function paidAnderson(input: {
  qty: number;
  costCents: number;
  shippingCents: number | null;
  extraUnassigned?: boolean;
}) {
  const { createPendingOrder, getOrder } = await import("./server/store");
  const { settleCheckoutSession } = await import("./server/ledger");
  const { getDb } = await import("./server/db");
  getDb()
    .prepare("UPDATE listings SET supplier_cost_cents = 0, supplier_shipping_cents = 0 WHERE product_id = ?")
    .run("KC-033");
  const pending = createPendingOrder({ productId: "KC-033", qty: input.qty, ship: SHIP });
  assert.ok(!("error" in pending), "error" in pending ? pending.error : "");
  if ("error" in pending) throw new Error(pending.error);
  getDb()
    .prepare("UPDATE listings SET supplier_cost_cents = ?, supplier_shipping_cents = ? WHERE product_id = ?")
    .run(input.costCents, input.shippingCents ?? 0, "KC-033");
  if (input.extraUnassigned) {
    getDb()
      .prepare(
        `INSERT INTO order_lines (
           order_id, position, product_id, sku, title, qty, personalization, rush, amount_cents, rush_cents
         ) VALUES (?, 2, 'ZZ-NONE', 'ZZ-NONE', 'Unlisted piece', 1, NULL, 0, 1000, 0)`,
      )
      .run(pending.order.id);
  }
  const charge = orderChargeCents(pending.order.amountCents, pending.order.taxCents, pending.order.rushCents);
  const settled = await settleCheckoutSession({
    id: `cs_${pending.order.id}`,
    url: null,
    status: "complete",
    payment_status: "paid",
    customer: null,
    subscription: null,
    amount_total: charge,
    metadata: { kind: "order", order_id: pending.order.id },
    payment_intent: { id: `pi_${pending.order.id}`, latest_charge: { id: `ch_${pending.order.id}` } },
  });
  assert.equal("error" in settled, false, "error" in settled ? settled.error : "");
  const order = getOrder(pending.order.id);
  assert.ok(order);
  return order!;
}

test("paid checkout mail, auto_supplier guardrails, and replay", async () => {
  const previousKey = process.env.STRIPE_SECRET_KEY;
  process.env.STRIPE_SECRET_KEY = "sk_test_vendor_mail";
  const { setMailDelivery, startMailCapture, stopMailCapture } = await import("./server/mail");
  const { notifyPaidOrderMail } = await import("./server/paid-order-mail");
  const { getDb } = await import("./server/db");
  setMailDelivery(async () => undefined);

  try {
    const capturedDefault = startMailCapture();
    const teak = await paidAnderson({ qty: 1, costCents: 0, shippingCents: 0 });
    const teakMail = capturedDefault.filter((message) => message.subject.includes(teak.number));
    assert.equal(
      teakMail.some((message) => message.subject === teamOrderSubject(teak.number, "Anderson Teak")),
      true,
    );
    assert.equal(
      teakMail.some((message) => message.subject === `New paid order ${teak.number}`),
      true,
    );
    const teakSheet = teakMail.find((message) => message.subject === teamOrderSubject(teak.number, "Anderson Teak"));
    assert.ok(teakSheet?.text.startsWith("XVAISLE_ORDER_V1"));
    assert.equal(teakSheet?.text.includes("ada@example.com"), false);
    assert.equal(teakSheet?.text.includes("sk_test"), false);
    stopMailCapture();

    const { createPendingOrder } = await import("./server/store");
    const { settleCheckoutSession } = await import("./server/ledger");
    const cake = createPendingOrder({
      productId: "EL-HC-CAKE",
      qty: 1,
      ship: SHIP,
      personalization: "Sam 5",
    });
    assert.ok(!("error" in cake), "error" in cake ? cake.error : "");
    if ("error" in cake) return;
    const cakeCharge = orderChargeCents(cake.order.amountCents, cake.order.taxCents, cake.order.rushCents);
    const cakeCapture = startMailCapture();
    const cakeSettled = await settleCheckoutSession({
      id: `cs_${cake.order.id}`,
      url: null,
      status: "complete",
      payment_status: "paid",
      customer: null,
      subscription: null,
      amount_total: cakeCharge,
      metadata: { kind: "order", order_id: cake.order.id },
      payment_intent: { id: `pi_${cake.order.id}`, latest_charge: { id: `ch_${cake.order.id}` } },
    });
    assert.equal("error" in cakeSettled, false);
    assert.equal(
      cakeCapture.some((message) => message.to === "elaverixpartystudio@gmail.com" && message.text.includes("Hi Valerie,")),
      true,
    );
    assert.equal(
      cakeCapture.some((message) => message.subject === `New paid order ${cake.order.number}`),
      true,
    );
    stopMailCapture();

    async function fallbackCase(reason: string, setup: () => Promise<void>) {
      await setup();
      setVendorRoutesForTest(routesWithAnderson("orders@supplier.example"));
      const mail = startMailCapture();
      const order = await paidAnderson({
        qty: 1,
        costCents: reason === "cost_unknown" ? 0 : 20000,
        shippingCents: 500,
        extraUnassigned: reason === "unassigned_sku",
      });
      const expectedReason = reason === "shipping_unknown" ? "cost_unknown" : reason;
      const sheet = mail.find((message) => message.subject === teamOrderSubject(order.number, "Anderson Teak"));
      assert.ok(sheet, `missing fallback sheet for ${reason}`);
      assert.match(sheet?.text ?? "", new RegExp(`fallback_reason: ${expectedReason}`));
      assert.equal(
        mail.some((message) => message.to === "orders@supplier.example"),
        false,
      );
      stopMailCapture();
      setVendorRoutesForTest(null);
      return order;
    }

    await fallbackCase("test_mode", async () => {
      process.env.STRIPE_SECRET_KEY = "sk_test_vendor_mail";
    });

    delete process.env.STRIPE_SECRET_KEY;

    setVendorRoutesForTest(routesWithAnderson(""));
    const missingMail = startMailCapture();
    const missingOrder = await paidAnderson({ qty: 1, costCents: 20000, shippingCents: 500 });
    const missingSheet = missingMail.find(
      (message) => message.subject === teamOrderSubject(missingOrder.number, "Anderson Teak"),
    );
    assert.match(missingSheet?.text ?? "", /fallback_reason: missing_supplier_email/);
    stopMailCapture();
    setVendorRoutesForTest(routesWithAnderson("orders@supplier.example"));

    await fallbackCase("unassigned_sku", async () => undefined);
    await fallbackCase("cost_unknown", async () => undefined);

    setVendorRoutesForTest(routesWithAnderson("orders@supplier.example"));
    const { createPendingOrder: createEqual } = await import("./server/store");
    const { settleCheckoutSession: settleEqual } = await import("./server/ledger");
    getDb()
      .prepare("UPDATE listings SET supplier_cost_cents = 0, supplier_shipping_cents = 0 WHERE product_id = ?")
      .run("KC-033");
    const equalPending = createEqual({ productId: "KC-033", qty: 1, ship: SHIP });
    assert.ok(!("error" in equalPending), "error" in equalPending ? equalPending.error : "");
    if ("error" in equalPending) return;
    getDb()
      .prepare("UPDATE listings SET supplier_cost_cents = ?, supplier_shipping_cents = 0 WHERE product_id = ?")
      .run(equalPending.order.amountCents, "KC-033");
    const equalMail = startMailCapture();
    const equalCharge = orderChargeCents(equalPending.order.amountCents, equalPending.order.taxCents, equalPending.order.rushCents);
    const equalSettled = await settleEqual({
      id: `cs_${equalPending.order.id}`,
      url: null,
      status: "complete",
      payment_status: "paid",
      customer: null,
      subscription: null,
      amount_total: equalCharge,
      metadata: { kind: "order", order_id: equalPending.order.id },
      payment_intent: { id: `pi_${equalPending.order.id}`, latest_charge: { id: `ch_${equalPending.order.id}` } },
    });
    assert.equal("error" in equalSettled, false);
    const equalSheet = equalMail.find(
      (message) => message.subject === teamOrderSubject(equalPending.order.number, "Anderson Teak"),
    );
    assert.match(equalSheet?.text ?? "", /fallback_reason: cost_not_below_paid/);
    stopMailCapture();
    const equalOrder = equalPending.order;

    getDb()
      .prepare("UPDATE listings SET supplier_cost_cents = 0, supplier_shipping_cents = 0 WHERE product_id = ?")
      .run("KC-033");
    const overPending = createEqual({ productId: "KC-033", qty: 1, ship: SHIP });
    assert.ok(!("error" in overPending), "error" in overPending ? overPending.error : "");
    if ("error" in overPending) return;
    getDb()
      .prepare("UPDATE listings SET supplier_cost_cents = 40001, supplier_shipping_cents = 0 WHERE product_id = ?")
      .run("KC-033");
    getDb().prepare("UPDATE order_lines SET amount_cents = 50000 WHERE order_id = ?").run(overPending.order.id);
    const overMail = startMailCapture();
    const overCharge = orderChargeCents(overPending.order.amountCents, overPending.order.taxCents, overPending.order.rushCents);
    const overSettled = await settleEqual({
      id: `cs_${overPending.order.id}`,
      url: null,
      status: "complete",
      payment_status: "paid",
      customer: null,
      subscription: null,
      amount_total: overCharge,
      metadata: { kind: "order", order_id: overPending.order.id },
      payment_intent: { id: `pi_${overPending.order.id}`, latest_charge: { id: `ch_${overPending.order.id}` } },
    });
    assert.equal("error" in overSettled, false);
    const overSheet = overMail.find(
      (message) => message.subject === teamOrderSubject(overPending.order.number, "Anderson Teak"),
    );
    assert.match(overSheet?.text ?? "", /fallback_reason: cost_over_limit/);
    stopMailCapture();

    getDb()
      .prepare("UPDATE listings SET supplier_cost_cents = 0, supplier_shipping_cents = 0 WHERE product_id = ?")
      .run("KC-033");
    const passPending = createEqual({ productId: "KC-033", qty: 1, ship: SHIP });
    assert.ok(!("error" in passPending), "error" in passPending ? passPending.error : "");
    if ("error" in passPending) return;
    getDb()
      .prepare("UPDATE listings SET supplier_cost_cents = 40000, supplier_shipping_cents = 0 WHERE product_id = ?")
      .run("KC-033");
    getDb().prepare("UPDATE order_lines SET amount_cents = 50000 WHERE order_id = ?").run(passPending.order.id);
    const passMail = startMailCapture();
    const passCharge = orderChargeCents(passPending.order.amountCents, passPending.order.taxCents, passPending.order.rushCents);
    const passSettled = await settleEqual({
      id: `cs_${passPending.order.id}`,
      url: null,
      status: "complete",
      payment_status: "paid",
      customer: null,
      subscription: null,
      amount_total: passCharge,
      metadata: { kind: "order", order_id: passPending.order.id },
      payment_intent: { id: `pi_${passPending.order.id}`, latest_charge: { id: `ch_${passPending.order.id}` } },
    });
    assert.equal("error" in passSettled, false);
    const passOrder = passPending.order;
    const supplier = passMail.find((message) => message.to === "orders@supplier.example");
    const sentCopy = passMail.find(
      (message) => message.subject === teamOrderSentSubject(passOrder.number, "Anderson Teak"),
    );
    assert.ok(supplier, "supplier order email");
    assert.equal(supplier?.subject, teamOrderSubject(passOrder.number, "Anderson Teak"));
    assert.equal(supplier?.text.startsWith("XVAISLE_ORDER_V1"), true);
    assert.equal(supplier?.text.includes("fallback_reason:"), false);
    assert.equal(/card|payment|stripe|ada@example.com/i.test(supplier?.text ?? ""), false);
    assert.ok(sentCopy, "team SENT copy");
    assert.equal(sentCopy?.to, COMPANY_EMAIL);
    assert.match(sentCopy?.text ?? "", /sent_to: orders@supplier.example/);
    assert.equal(
      passMail.some((message) => message.subject === teamOrderSubject(passOrder.number, "Anderson Teak") && message.to === COMPANY_EMAIL),
      false,
    );
    const beforeReplay = passMail.length;
    await notifyPaidOrderMail(passOrder.id, { paymentStatus: "paid" });
    assert.equal(passMail.length, beforeReplay);
    stopMailCapture();

    getDb()
      .prepare("UPDATE listings SET supplier_cost_cents = 0, supplier_shipping_cents = 0 WHERE product_id = ?")
      .run("KC-033");
    const mixed = createPendingOrder({ productId: "KC-033", qty: 1, ship: SHIP });
    assert.ok(!("error" in mixed), "error" in mixed ? mixed.error : "");
    if ("error" in mixed) return;
    getDb()
      .prepare(
        `INSERT INTO order_lines (
           order_id, position, product_id, sku, title, qty, personalization, rush, amount_cents, rush_cents
         ) VALUES (?, 2, 'EL-HC-CAKE', 'EL-HC-CAKE', 'Happy Camper 3D Cake Topper', 1, 'Sam 5', 0, 3499, 0),
                (?, 3, 'AD-CP36', 'AD-CP36', 'American Dog crate', 1, NULL, 0, 9500, 0)`,
      )
      .run(mixed.order.id, mixed.order.id);
    const mixedMail = startMailCapture();
    const mixedCharge = orderChargeCents(mixed.order.amountCents, mixed.order.taxCents, mixed.order.rushCents);
    setVendorRoutesForTest(null);
    const mixedSettled = await settleCheckoutSession({
      id: `cs_${mixed.order.id}`,
      url: null,
      status: "complete",
      payment_status: "paid",
      customer: null,
      subscription: null,
      amount_total: mixedCharge,
      metadata: { kind: "order", order_id: mixed.order.id },
      payment_intent: { id: `pi_${mixed.order.id}`, latest_charge: { id: `ch_${mixed.order.id}` } },
    });
    assert.equal("error" in mixedSettled, false);
    assert.equal(
      mixedMail.some((message) => message.subject === teamOrderSubject(mixed.order.number, "Anderson Teak")),
      true,
    );
    assert.equal(
      mixedMail.some((message) => message.subject === teamOrderSubject(mixed.order.number, "American Dog")),
      true,
    );
    assert.equal(
      mixedMail.some((message) => message.to === "elaverixpartystudio@gmail.com"),
      true,
    );
    stopMailCapture();

    setMailDelivery(async () => {
      throw new Error("mail down");
    });
    getDb()
      .prepare("UPDATE listings SET supplier_cost_cents = 0, supplier_shipping_cents = 0 WHERE product_id = ?")
      .run("KC-033");
    const down = createPendingOrder({ productId: "KC-033", qty: 1, ship: SHIP });
    assert.ok(!("error" in down), "error" in down ? down.error : "");
    if ("error" in down) return;
    const downCharge = orderChargeCents(down.order.amountCents, down.order.taxCents, down.order.rushCents);
    const downSettled = await settleCheckoutSession({
      id: `cs_${down.order.id}`,
      url: null,
      status: "complete",
      payment_status: "paid",
      customer: null,
      subscription: null,
      amount_total: downCharge,
      metadata: { kind: "order", order_id: down.order.id },
      payment_intent: { id: `pi_${down.order.id}`, latest_charge: { id: `ch_${down.order.id}` } },
    });
    assert.equal("error" in downSettled, false);
    setMailDelivery(async () => undefined);

    const locked = startMailCapture();
    getDb()
      .prepare("UPDATE listings SET supplier_cost_cents = 1000, supplier_shipping_cents = 0 WHERE product_id = ?")
      .run("KC-033");
    await notifyPaidOrderMail(equalOrder.id, { paymentStatus: "paid" });
    assert.equal(locked.length, 0);
    const decision = getDb()
      .prepare("SELECT decision, fallback_reason FROM order_vendor_mail WHERE order_id = ? AND vendor_id = ? AND kind = 'decision'")
      .get(equalOrder.id, "anderson-teak") as { decision: string; fallback_reason: string };
    assert.equal(decision.decision, "team");
    assert.equal(decision.fallback_reason, "cost_not_below_paid");
    stopMailCapture();
  } finally {
    setVendorRoutesForTest(null);
    if (previousKey === undefined) delete process.env.STRIPE_SECRET_KEY;
    else process.env.STRIPE_SECRET_KEY = previousKey;
    stopMailCapture();
  }
});
