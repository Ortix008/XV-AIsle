import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { COMPANY_EMAIL } from "./company";
import { orderChargeCents } from "./order-total";
import {
  makerShipByStamp,
  newYorkStamp,
  parseTeamOrderSheet,
  renderAutoOrderMail,
  renderTeamOrderSheet,
} from "./vendor-order-mail";
import {
  addBusinessDaysSkipping,
  formatISODate,
  newYorkStamp as deadlineStamp,
  shipDeadline,
  storeHolidays,
} from "./business-days";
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
  assert.equal(matchVendor({ sku: "APC-FSSABK" }).id, "alpcour");
  assert.equal(matchVendor({ sku: "APC-RSSBK" }).id, "alpcour");
  assert.equal(DEFAULT_VENDOR_ROUTES.find((route) => route.id === "alpcour")?.mode, "team");
});

test("team sheet parser round-trips escaped personalization", () => {
  const vendor = DEFAULT_VENDOR_ROUTES.find((route) => route.id === "anderson-teak");
  assert.ok(vendor);
  if (!vendor) return;
  const sheet = renderTeamOrderSheet({
    vendor,
    order: {
      number: "XV-9",
      paidAt: Date.UTC(2026, 11, 29, 17),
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
  assert.equal(parsed.shipToLine2, "None");
  assert.equal(parsed.orderDate, "2026-12-29");
});

test("team sheet encodes address newlines and parses fallback fields before END", () => {
  const vendor = DEFAULT_VENDOR_ROUTES.find((route) => route.id === "anderson-teak");
  assert.ok(vendor);
  if (!vendor) return;
  const sheet = renderTeamOrderSheet({
    vendor,
    fallbackReason: "test_mode",
    order: {
      number: "XV-10",
      paidAt: Date.UTC(2026, 11, 29, 17),
      shipToName: "Ada\nBuyer",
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
          title: "Cart",
          qty: 1,
          personalization: null,
          rush: false,
          shipDaysMax: 3,
          supplierCostUnitCents: null,
        },
        {
          sku: "LS-024",
          title: "Chair",
          qty: 1,
          personalization: null,
          rush: false,
          shipDaysMax: 9,
          supplierCostUnitCents: null,
        },
      ],
    },
  });
  assert.match(sheet.text, /ship_to_name: Ada\\nBuyer/);
  assert.equal(sheet.text.includes("ship_to_name: Ada\nBuyer"), false);
  const end = sheet.text.indexOf("\nEND\n");
  const reason = sheet.text.indexOf("fallback_reason: test_mode");
  assert.equal(reason > 0 && reason < end, true);
  const parsed = parseTeamOrderSheet(sheet.text);
  assert.equal(parsed.shipToName, "Ada\nBuyer");
  assert.equal(parsed.fallbackReason, "test_mode");
  assert.equal(parsed.lines[0]?.personalization, "None");
  assert.equal(parsed.shipBy, "2027-01-01");
});

test("order dates use the New York calendar day of payment", () => {
  assert.equal(newYorkStamp(Date.UTC(2026, 11, 29, 2)), "2026-12-28");
  assert.equal(newYorkStamp(Date.UTC(2026, 11, 29, 17)), "2026-12-29");
});

test("maker email includes a rush line for each item", () => {
  const vendor = DEFAULT_VENDOR_ROUTES.find((route) => route.id === "elaverix");
  assert.ok(vendor);
  if (!vendor) return;
  const mail = renderAutoOrderMail({
    vendor,
    order: {
      number: "XV-11",
      paidAt: Date.UTC(2026, 11, 29, 17),
      shipToName: "Ada Buyer",
      shipToLine1: "1 Example Street",
      shipToLine2: "",
      shipToCity: "Atlanta",
      shipToState: "GA",
      shipToPostal: "30303",
      shipToCountry: "United States",
      rush: true,
      lines: [
        {
          sku: "EL-HC-CAKE",
          title: "Happy Camper 3D Cake Topper",
          qty: 1,
          personalization: "Sam 5",
          rush: true,
          shipDaysMax: 7,
          supplierCostUnitCents: null,
        },
      ],
    },
  });
  assert.match(mail.text, /- Rush: yes/);
  assert.match(
    mail.text,
    /This shopper chose the rush option\. Requested rush ship-by: December 30, 2026\. Before we promise any rush date, could you confirm whether you can take this as a rush order, and the date you could ship it by\?/,
  );
  assert.match(
    mail.html,
    /This shopper chose the rush option\. Requested rush ship-by: December 30, 2026\. Before we promise any rush date, could you confirm whether you can take this as a rush order, and the date you could ship it by\?/,
  );
  assert.equal(mail.text.includes("$25"), false);
  assert.equal(mail.html.includes("$25"), false);
  assert.equal(mail.text.includes("Xavier"), false);
  assert.match(mail.text, /Thank you so much,\nXV-AIsle/);
  assert.match(mail.html, /Thank you so much,<br>XV-AIsle/);
  assert.equal(mail.html.includes("Xavier"), false);
});

test("maker ship-by is never later than the listing or shopper deadline", () => {
  const vendor = DEFAULT_VENDOR_ROUTES.find((route) => route.id === "elaverix");
  assert.ok(vendor);
  if (!vendor) return;
  const previous = process.env.STORE_HOLIDAYS;
  const orderFor = (paidAt: number) => ({
    number: "XV-22",
    paidAt,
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
        sku: "EL-HC-CAKE",
        title: "Happy Camper 3D Cake Topper",
        qty: 1,
        personalization: "Sam 5",
        rush: false,
        shipDaysMax: 7,
        supplierCostUnitCents: null,
      },
    ],
  });
  const assertNotLater = (paidAt: number, holidays: ReadonlySet<string>) => {
    const stamp = makerShipByStamp(paidAt, 7, holidays);
    const listing = deadlineStamp(shipDeadline(paidAt, 7));
    const shopper = deadlineStamp(addBusinessDaysSkipping(paidAt, 7, holidays));
    assert.equal(stamp <= listing, true);
    assert.equal(stamp <= shopper, true);
    const mail = renderAutoOrderMail({ vendor, order: orderFor(paidAt), holidays });
    const label = formatISODate(stamp);
    assert.match(mail.text, new RegExp(`Please ship by: ${label}`));
    assert.match(mail.text, new RegExp(`make it by ${label}`));
    assert.equal(mail.html.includes(label), true);
  };
  try {
    process.env.STORE_HOLIDAYS = "2027-01-01";
    const listed = storeHolidays();
    assertNotLater(Date.UTC(2026, 11, 29, 17), listed);
    assertNotLater(Date.UTC(2026, 11, 30, 4), listed);
    delete process.env.STORE_HOLIDAYS;
    const unlisted = storeHolidays();
    assertNotLater(Date.UTC(2026, 11, 29, 17), unlisted);
    assertNotLater(Date.UTC(2026, 11, 30, 4), unlisted);
    for (let day = 0; day < 28; day += 1) {
      const paidAt = Date.UTC(2026, 11, 14 + day, 17);
      assertNotLater(paidAt, unlisted);
      assertNotLater(paidAt, listed);
      assertNotLater(Date.UTC(2026, 11, 14 + day, 4), listed);
    }
  } finally {
    if (previous === undefined) delete process.env.STORE_HOLIDAYS;
    else process.env.STORE_HOLIDAYS = previous;
  }
});

test("sendMail keeps a valid replyTo and drops an invalid one", async () => {
  const { sendMail, startMailCapture, stopMailCapture, setMailDelivery } = await import("./server/mail");
  setMailDelivery(async () => undefined);
  const captured = startMailCapture();
  await sendMail({
    to: "orders@example.test",
    replyTo: "Team Desk <desk@example.test>\nBcc: hidden@example.test",
    subject: "Reply test",
    text: "Hello",
  });
  await sendMail({
    to: "orders@example.test",
    replyTo: COMPANY_EMAIL,
    subject: "Reply ok",
    text: "Hello",
  });
  assert.equal(captured[0]?.replyTo, undefined);
  assert.equal(captured[1]?.replyTo, COMPANY_EMAIL);
  stopMailCapture();
  setMailDelivery(null);
});

test("auto_supplier guardrails name the first failing reason", () => {
  const base = {
    paymentStatus: "paid",
    orderPaid: true,
    testMode: false,
    liveMode: true,
    supplierOrderEmail: "orders@supplier.example",
    orderHasUnassignedSku: false,
    orderNeedsReview: false,
    lines: [{ supplierCostCents: 20000, supplierShippingCents: 500, paidCents: 35400 }],
  };
  assert.deepEqual(evaluateAutoSupplier(base), { ok: true });
  assert.deepEqual(evaluateAutoSupplier({ ...base, paymentStatus: "unpaid" }), { ok: false, reason: "not_paid" });
  assert.deepEqual(evaluateAutoSupplier({ ...base, testMode: true }), { ok: false, reason: "test_mode" });
  assert.deepEqual(evaluateAutoSupplier({ ...base, liveMode: false }), { ok: false, reason: "not_live" });
  assert.deepEqual(evaluateAutoSupplier({ ...base, orderNeedsReview: true }), { ok: false, reason: "order_needs_review" });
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
  assert.deepEqual(
    evaluateAutoSupplier({
      ...base,
      lines: [{ supplierCostCents: 39900, supplierShippingCents: 200, paidCents: 70800 }],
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
  const previousAlert = process.env.ORDER_ALERT_EMAIL;
  process.env.STRIPE_SECRET_KEY = "sk_test_vendor_mail";
  process.env.ORDER_ALERT_EMAIL = "ops@example.test";
  const { setMailDelivery, startMailCapture, stopMailCapture } = await import("./server/mail");
  const { notifyPaidOrderMail } = await import("./server/paid-order-mail");
  const { getDb } = await import("./server/db");
  setMailDelivery(async () => undefined);

  try {
    const capturedDefault = startMailCapture();
    const teak = await paidAnderson({ qty: 1, costCents: 0, shippingCents: 0 });
    const teakMail = capturedDefault.filter((message) => message.subject.includes(teak.number));
    assert.equal(
      teakMail.some((message) => message.subject === `[TEST] ${teamOrderSubject(teak.number, "Anderson Teak")}`),
      true,
    );
    assert.equal(
      teakMail.filter((message) => message.subject === `New paid order ${teak.number}`).length,
      1,
    );
    assert.equal(
      teakMail.some((message) => message.subject.includes("[TEST] New paid order")),
      false,
    );
    const teakSheet = teakMail.find((message) => message.subject === `[TEST] ${teamOrderSubject(teak.number, "Anderson Teak")}`);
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
      cakeCapture.some(
        (message) =>
          message.to === COMPANY_EMAIL &&
          message.subject.startsWith("[TEST] New XV-AIsle order") &&
          message.text.includes("Hi Valerie,") &&
          message.text.includes("- Rush: no") &&
          (message.cc ?? []).length === 0,
      ),
      true,
    );
    assert.equal(
      cakeCapture.some((message) => message.to === "elaverixpartystudio@gmail.com"),
      false,
    );
    assert.equal(
      cakeCapture.filter((message) => message.subject === `New paid order ${cake.order.number}`).length,
      1,
    );
    assert.equal(
      cakeCapture.some((message) => message.subject.includes("[TEST] New paid order")),
      false,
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
      const prefix = process.env.STRIPE_SECRET_KEY?.startsWith("sk_test") ? "[TEST] " : "";
      const sheet = mail.find((message) => message.subject === `${prefix}${teamOrderSubject(order.number, "Anderson Teak")}`);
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

    process.env.STRIPE_SECRET_KEY = "sk_live_vendor_mail";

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
    assert.equal(supplier?.text.includes("Place this order with the supplier"), false);
    assert.equal(supplier?.replyTo, COMPANY_EMAIL);
    assert.equal(/card|payment|stripe|ada@example.com/i.test(supplier?.text ?? ""), false);
    assert.ok(sentCopy, "team SENT copy");
    assert.equal(sentCopy?.to, COMPANY_EMAIL);
    assert.match(sentCopy?.text ?? "", /sent_to: orders@supplier.example/);
    assert.equal(sentCopy?.text.includes("Place this order with the supplier"), false);
    assert.equal((sentCopy?.text.indexOf("sent_to:") ?? -1) < (sentCopy?.text.indexOf("\nEND") ?? -1), true);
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
      mixedMail.some((message) => message.to === "elaverixpartystudio@gmail.com" && message.replyTo === COMPANY_EMAIL),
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

    process.env.STRIPE_SECRET_KEY = "sk_live_vendor_mail";
    setVendorRoutesForTest(null);
    getDb()
      .prepare("UPDATE listings SET supplier_cost_cents = 0, supplier_shipping_cents = 0 WHERE product_id = ?")
      .run("KC-033");
    const concurrentPending = createPendingOrder({ productId: "KC-033", qty: 1, ship: SHIP });
    assert.ok(!("error" in concurrentPending), "error" in concurrentPending ? concurrentPending.error : "");
    if ("error" in concurrentPending) return;
    const concurrentCharge = orderChargeCents(
      concurrentPending.order.amountCents,
      concurrentPending.order.taxCents,
      concurrentPending.order.rushCents,
    );
    const concurrentSettled = await settleCheckoutSession({
      id: `cs_${concurrentPending.order.id}`,
      url: null,
      status: "complete",
      payment_status: "paid",
      customer: null,
      subscription: null,
      amount_total: concurrentCharge,
      metadata: { kind: "order", order_id: concurrentPending.order.id },
      payment_intent: {
        id: `pi_${concurrentPending.order.id}`,
        latest_charge: { id: `ch_${concurrentPending.order.id}` },
      },
    });
    assert.equal("error" in concurrentSettled, false);
    getDb().prepare("DELETE FROM order_vendor_mail WHERE order_id = ? AND kind != 'decision'").run(concurrentPending.order.id);
    setMailDelivery(async () => {
      await new Promise((resolve) => setTimeout(resolve, 40));
    });
    const concurrentMail = startMailCapture();
    await Promise.all([
      notifyPaidOrderMail(concurrentPending.order.id, { paymentStatus: "paid" }),
      notifyPaidOrderMail(concurrentPending.order.id, { paymentStatus: "paid" }),
    ]);
    const alertCount = concurrentMail.filter((message) => message.subject.includes(`New paid order ${concurrentPending.order.number}`)).length;
    const sheetCount = concurrentMail.filter((message) =>
      message.subject.includes(teamOrderSubject(concurrentPending.order.number, "Anderson Teak")),
    ).length;
    assert.equal(alertCount, 0);
    assert.equal(sheetCount, 1);
    stopMailCapture();
    setMailDelivery(async () => undefined);

    const shippedMail = startMailCapture();
    getDb().prepare("UPDATE orders SET status = 'shipped' WHERE id = ?").run(concurrentPending.order.id);
    const resettle = await settleCheckoutSession({
      id: `cs_${concurrentPending.order.id}`,
      url: null,
      status: "complete",
      payment_status: "paid",
      customer: null,
      subscription: null,
      amount_total: concurrentCharge,
      metadata: { kind: "order", order_id: concurrentPending.order.id },
      payment_intent: {
        id: `pi_${concurrentPending.order.id}`,
        latest_charge: { id: `ch_${concurrentPending.order.id}` },
      },
    });
    assert.equal("error" in resettle, false);
    await notifyPaidOrderMail(concurrentPending.order.id, { paymentStatus: "paid" });
    assert.equal(shippedMail.length, 0);
    stopMailCapture();

    getDb()
      .prepare("UPDATE listings SET supplier_cost_cents = 0, supplier_shipping_cents = 0 WHERE product_id = ?")
      .run("KC-033");
    const waitPending = createPendingOrder({ productId: "KC-033", qty: 1, ship: SHIP });
    assert.ok(!("error" in waitPending), "error" in waitPending ? waitPending.error : "");
    if ("error" in waitPending) return;
    const waitCharge = orderChargeCents(waitPending.order.amountCents, waitPending.order.taxCents, waitPending.order.rushCents);
    await settleCheckoutSession({
      id: `cs_${waitPending.order.id}`,
      url: null,
      status: "complete",
      payment_status: "paid",
      customer: null,
      subscription: null,
      amount_total: waitCharge,
      metadata: { kind: "order", order_id: waitPending.order.id },
      payment_intent: { id: `pi_${waitPending.order.id}`, latest_charge: { id: `ch_${waitPending.order.id}` } },
    });
    getDb().prepare("DELETE FROM order_vendor_mail WHERE order_id = ? AND kind != 'decision'").run(waitPending.order.id);
    getDb().prepare("UPDATE orders SET status = 'fulfilling' WHERE id = ?").run(waitPending.order.id);
    const waitMail = startMailCapture();
    await notifyPaidOrderMail(waitPending.order.id, { paymentStatus: "paid" });
    assert.equal(waitMail.length, 0);
    getDb().prepare("UPDATE orders SET status = 'needs_placing' WHERE id = ?").run(waitPending.order.id);
    await notifyPaidOrderMail(waitPending.order.id, { paymentStatus: "paid" });
    assert.equal(waitMail.length > 0, true);
    stopMailCapture();

    getDb().prepare("UPDATE orders SET fulfillment_flag = 'review' WHERE id = ?").run(cake.order.id);
    getDb().prepare("DELETE FROM order_vendor_mail WHERE order_id = ? AND kind != 'decision'").run(cake.order.id);
    getDb()
      .prepare("UPDATE order_vendor_mail SET decision = 'team', fallback_reason = 'order_needs_review' WHERE order_id = ? AND vendor_id = 'elaverix' AND kind = 'decision'")
      .run(cake.order.id);
    const reviewMail = startMailCapture();
    await notifyPaidOrderMail(cake.order.id, { paymentStatus: "paid" });
    assert.equal(
      reviewMail.some((message) => message.to === "elaverixpartystudio@gmail.com"),
      false,
    );
    assert.equal(
      reviewMail.some((message) => message.text.includes("fallback_reason: order_needs_review")),
      true,
    );
    stopMailCapture();

    setVendorRoutesForTest(routesWithAnderson("orders@supplier.example"));
    getDb()
      .prepare("UPDATE listings SET supplier_cost_cents = 0, supplier_shipping_cents = 0 WHERE product_id = ?")
      .run("KC-033");
    const stalePending = createPendingOrder({ productId: "KC-033", qty: 1, ship: SHIP });
    assert.ok(!("error" in stalePending), "error" in stalePending ? stalePending.error : "");
    if ("error" in stalePending) return;
    getDb()
      .prepare("UPDATE listings SET supplier_cost_cents = 20000, supplier_shipping_cents = 0 WHERE product_id = ?")
      .run("KC-033");
    getDb().prepare("UPDATE order_lines SET amount_cents = 50000 WHERE order_id = ?").run(stalePending.order.id);
    const staleCharge = orderChargeCents(stalePending.order.amountCents, stalePending.order.taxCents, stalePending.order.rushCents);
    await settleCheckoutSession({
      id: `cs_${stalePending.order.id}`,
      url: null,
      status: "complete",
      payment_status: "paid",
      customer: null,
      subscription: null,
      amount_total: staleCharge,
      metadata: { kind: "order", order_id: stalePending.order.id },
      payment_intent: { id: `pi_${stalePending.order.id}`, latest_charge: { id: `ch_${stalePending.order.id}` } },
    });
    getDb()
      .prepare("DELETE FROM order_vendor_mail WHERE order_id = ? AND kind IN ('auto_supplier', 'auto_supplier_copy', 'team')")
      .run(stalePending.order.id);
    getDb()
      .prepare(
        "INSERT INTO order_vendor_mail (order_id, vendor_id, kind, sent_at, claimed_at, decision, fallback_reason) VALUES (?, 'anderson-teak', 'auto_supplier', NULL, ?, NULL, NULL)",
      )
      .run(stalePending.order.id, Date.now() - 20 * 60 * 1000);
    const { sweepPaidOrderMail } = await import("./server/paid-order-mail");
    const staleMail = startMailCapture();
    await sweepPaidOrderMail();
    assert.equal(
      staleMail.some((message) => message.to === "orders@supplier.example"),
      false,
    );
    assert.equal(
      staleMail.some((message) => message.text.includes("fallback_reason: supplier_send_uncertain")),
      true,
    );
    stopMailCapture();

    getDb()
      .prepare("UPDATE listings SET supplier_cost_cents = 0, supplier_shipping_cents = 0 WHERE product_id = ?")
      .run("KC-033");
    setVendorRoutesForTest(null);
    const retryPending = createPendingOrder({ productId: "KC-033", qty: 1, ship: SHIP });
    assert.ok(!("error" in retryPending), "error" in retryPending ? retryPending.error : "");
    if ("error" in retryPending) return;
    setMailDelivery(async () => {
      throw new Error("mail down");
    });
    const retryCharge = orderChargeCents(retryPending.order.amountCents, retryPending.order.taxCents, retryPending.order.rushCents);
    await settleCheckoutSession({
      id: `cs_${retryPending.order.id}`,
      url: null,
      status: "complete",
      payment_status: "paid",
      customer: null,
      subscription: null,
      amount_total: retryCharge,
      metadata: { kind: "order", order_id: retryPending.order.id },
      payment_intent: { id: `pi_${retryPending.order.id}`, latest_charge: { id: `ch_${retryPending.order.id}` } },
    });
    setMailDelivery(async () => undefined);
    const retryMail = startMailCapture();
    await sweepPaidOrderMail();
    assert.equal(
      retryMail.some((message) => message.subject === teamOrderSubject(retryPending.order.number, "Anderson Teak")),
      true,
    );
    stopMailCapture();

    const frozen = getDb()
      .prepare("SELECT decision FROM order_vendor_mail WHERE order_id = ? AND vendor_id = 'anderson-teak' AND kind = 'decision'")
      .get(retryPending.order.id) as { decision: string };
    assert.equal(frozen.decision, "team");
    setVendorRoutesForTest(
      DEFAULT_VENDOR_ROUTES.map((route) => (route.id === "anderson-teak" ? { ...route, mode: "auto" as const } : route)),
    );
    const frozenMail = startMailCapture();
    await notifyPaidOrderMail(retryPending.order.id, { paymentStatus: "paid" });
    assert.equal(frozenMail.length, 0);
    stopMailCapture();

    process.env.STRIPE_SECRET_KEY = "sk_live_vendor_mail";
    setVendorRoutesForTest(null);
    const { enrollPaidOrderMail } = await import("./server/paid-order-mail");
    getDb()
      .prepare("UPDATE listings SET supplier_cost_cents = 0, supplier_shipping_cents = 0 WHERE product_id = ?")
      .run("EL-HC-CAKE");
    const reviewPending = createPendingOrder({
      productId: "EL-HC-CAKE",
      qty: 1,
      ship: SHIP,
      personalization: "Sam 5",
    });
    assert.ok(!("error" in reviewPending), "error" in reviewPending ? reviewPending.error : "");
    if ("error" in reviewPending) return;
    getDb()
      .prepare("UPDATE orders SET status = 'paid', paid_at = ?, fulfillment_flag = 'retried' WHERE id = ?")
      .run(Date.now(), reviewPending.order.id);
    enrollPaidOrderMail(reviewPending.order.id, { paymentStatus: "paid" });
    getDb().prepare("UPDATE orders SET status = 'needs_placing' WHERE id = ?").run(reviewPending.order.id);
    const reviewCapture = startMailCapture();
    await notifyPaidOrderMail(reviewPending.order.id, { paymentStatus: "paid" });
    assert.equal(
      reviewCapture.some((message) => message.to === "elaverixpartystudio@gmail.com"),
      false,
    );
    assert.equal(
      reviewCapture.some(
        (message) => message.to === COMPANY_EMAIL && message.text.includes("fallback_reason: order_needs_review"),
      ),
      true,
    );
    stopMailCapture();

    getDb()
      .prepare("UPDATE listings SET supplier_cost_cents = 0, supplier_shipping_cents = 0 WHERE product_id = ?")
      .run("KC-033");
    const sentPending = createPendingOrder({ productId: "KC-033", qty: 1, ship: SHIP });
    assert.ok(!("error" in sentPending), "error" in sentPending ? sentPending.error : "");
    if ("error" in sentPending) return;
    getDb().prepare("UPDATE orders SET status = 'paid', paid_at = ? WHERE id = ?").run(Date.now(), sentPending.order.id);
    enrollPaidOrderMail(sentPending.order.id, { paymentStatus: "paid" });
    getDb().prepare("UPDATE orders SET status = 'sent_to_supplier' WHERE id = ?").run(sentPending.order.id);
    const sentCapture = startMailCapture();
    await notifyPaidOrderMail(sentPending.order.id, { paymentStatus: "paid" });
    assert.equal(
      sentCapture.some((message) => message.subject.includes(teamOrderSubject(sentPending.order.number, "Anderson Teak"))),
      false,
    );
    stopMailCapture();

    getDb().prepare("UPDATE orders SET status = 'test', paid_at = ? WHERE id = ?").run(Date.now(), sentPending.order.id);
    const testCapture = startMailCapture();
    await notifyPaidOrderMail(sentPending.order.id, { paymentStatus: "paid" });
    assert.equal(testCapture.length, 0);
    stopMailCapture();

    delete process.env.STRIPE_SECRET_KEY;
    setVendorRoutesForTest(routesWithAnderson("orders@supplier.example"));
    getDb()
      .prepare("UPDATE listings SET supplier_cost_cents = 0, supplier_shipping_cents = 0 WHERE product_id = ?")
      .run("KC-033");
    const livePending = createPendingOrder({ productId: "KC-033", qty: 1, ship: SHIP });
    assert.ok(!("error" in livePending), "error" in livePending ? livePending.error : "");
    if ("error" in livePending) return;
    getDb()
      .prepare("UPDATE listings SET supplier_cost_cents = 20000, supplier_shipping_cents = 0 WHERE product_id = ?")
      .run("KC-033");
    getDb().prepare("UPDATE order_lines SET amount_cents = 50000 WHERE order_id = ?").run(livePending.order.id);
    getDb().prepare("UPDATE orders SET status = 'paid', paid_at = ? WHERE id = ?").run(Date.now(), livePending.order.id);
    enrollPaidOrderMail(livePending.order.id, { paymentStatus: "paid" });
    getDb().prepare("UPDATE orders SET status = 'needs_placing' WHERE id = ?").run(livePending.order.id);
    const liveCapture = startMailCapture();
    await notifyPaidOrderMail(livePending.order.id, { paymentStatus: "paid" });
    assert.equal(
      liveCapture.some((message) => message.to === "orders@supplier.example"),
      false,
    );
    assert.equal(
      liveCapture.some((message) => message.text.includes("fallback_reason: not_live")),
      true,
    );
    stopMailCapture();

    process.env.STRIPE_SECRET_KEY = "sk_live_vendor_mail";
    getDb()
      .prepare("UPDATE listings SET supplier_cost_cents = 0, supplier_shipping_cents = 0 WHERE product_id = ?")
      .run("KC-033");
    const qtyPending = createPendingOrder({ productId: "KC-033", qty: 2, ship: SHIP });
    assert.ok(!("error" in qtyPending), "error" in qtyPending ? qtyPending.error : "");
    if ("error" in qtyPending) return;
    getDb()
      .prepare("UPDATE listings SET supplier_cost_cents = 20000, supplier_shipping_cents = 100 WHERE product_id = ?")
      .run("KC-033");
    getDb().prepare("UPDATE order_lines SET amount_cents = 90000 WHERE order_id = ?").run(qtyPending.order.id);
    const qtyCharge = orderChargeCents(qtyPending.order.amountCents, qtyPending.order.taxCents, qtyPending.order.rushCents);
    const qtyMail = startMailCapture();
    const qtySettled = await settleCheckoutSession({
      id: `cs_${qtyPending.order.id}`,
      url: null,
      status: "complete",
      payment_status: "paid",
      customer: null,
      subscription: null,
      amount_total: qtyCharge,
      metadata: { kind: "order", order_id: qtyPending.order.id },
      payment_intent: { id: `pi_${qtyPending.order.id}`, latest_charge: { id: `ch_${qtyPending.order.id}` } },
    });
    assert.equal("error" in qtySettled, false);
    assert.equal(
      qtyMail.some((message) => message.to === "orders@supplier.example"),
      false,
    );
    assert.equal(
      qtyMail.some((message) => message.text.includes("fallback_reason: cost_over_limit")),
      true,
    );
    stopMailCapture();

    getDb()
      .prepare("UPDATE listings SET supplier_cost_cents = 0, supplier_shipping_cents = 0 WHERE product_id = ?")
      .run("KC-033");
    const failPending = createPendingOrder({ productId: "KC-033", qty: 1, ship: SHIP });
    assert.ok(!("error" in failPending), "error" in failPending ? failPending.error : "");
    if ("error" in failPending) return;
    getDb()
      .prepare("UPDATE listings SET supplier_cost_cents = 20000, supplier_shipping_cents = 0 WHERE product_id = ?")
      .run("KC-033");
    getDb().prepare("UPDATE order_lines SET amount_cents = 50000 WHERE order_id = ?").run(failPending.order.id);
    setMailDelivery(async (message) => {
      if (message.to === "orders@supplier.example") throw new Error("supplier mail down");
    });
    const failCharge = orderChargeCents(failPending.order.amountCents, failPending.order.taxCents, failPending.order.rushCents);
    const failMail = startMailCapture();
    await settleCheckoutSession({
      id: `cs_${failPending.order.id}`,
      url: null,
      status: "complete",
      payment_status: "paid",
      customer: null,
      subscription: null,
      amount_total: failCharge,
      metadata: { kind: "order", order_id: failPending.order.id },
      payment_intent: { id: `pi_${failPending.order.id}`, latest_charge: { id: `ch_${failPending.order.id}` } },
    });
    assert.equal(
      failMail.some((message) => message.subject === teamOrderSentSubject(failPending.order.number, "Anderson Teak")),
      false,
    );
    assert.equal(
      failMail.some((message) => message.text.includes("fallback_reason: supplier_send_uncertain")),
      true,
    );
    stopMailCapture();
    setMailDelivery(async () => undefined);
    setVendorRoutesForTest(null);
  } finally {
    setVendorRoutesForTest(null);
    if (previousKey === undefined) delete process.env.STRIPE_SECRET_KEY;
    else process.env.STRIPE_SECRET_KEY = previousKey;
    if (previousAlert === undefined) delete process.env.ORDER_ALERT_EMAIL;
    else process.env.ORDER_ALERT_EMAIL = previousAlert;
    stopMailCapture();
  }
});

test("uncertain auto sends retry with a duplicate warning that survives restart", async () => {
  const previousKey = process.env.STRIPE_SECRET_KEY;
  process.env.STRIPE_SECRET_KEY = "sk_live_vendor_mail";
  const { setMailDelivery, startMailCapture, stopMailCapture } = await import("./server/mail");
  const { notifyPaidOrderMail } = await import("./server/paid-order-mail");
  const { createPendingOrder } = await import("./server/store");
  const { settleCheckoutSession } = await import("./server/ledger");
  const { getDb, closeDb } = await import("./server/db");
  const notice = (number: string) =>
    `This may be a duplicate of an email we already sent for order ${number}. It is the same order, so please make it only once.`;

  async function paidCake() {
    const pending = createPendingOrder({
      productId: "EL-HC-CAKE",
      qty: 1,
      ship: SHIP,
      personalization: "Sam 5",
    });
    assert.ok(!("error" in pending), "error" in pending ? pending.error : "");
    if ("error" in pending) throw new Error(pending.error);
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
    assert.equal("error" in settled, false);
    return pending.order;
  }

  try {
    setVendorRoutesForTest(null);
    let failUncertain = true;
    setMailDelivery(async () => {
      if (!failUncertain) return;
      const error = new Error("drop") as Error & { uncertain: boolean };
      error.uncertain = true;
      throw error;
    });
    const uncertainOrder = await paidCake();
    getDb().prepare("DELETE FROM order_vendor_mail WHERE order_id = ? AND kind = 'auto'").run(uncertainOrder.id);
    failUncertain = true;
    await notifyPaidOrderMail(uncertainOrder.id, { paymentStatus: "paid" });
    const uncertainRow = getDb()
      .prepare("SELECT uncertain FROM order_vendor_mail WHERE order_id = ? AND vendor_id = 'elaverix' AND kind = 'decision'")
      .get(uncertainOrder.id) as { uncertain: number };
    assert.equal(uncertainRow.uncertain, 1);
    closeDb();
    failUncertain = false;
    setMailDelivery(async () => undefined);
    const retryMail = startMailCapture();
    await notifyPaidOrderMail(uncertainOrder.id, { paymentStatus: "paid" });
    const retried = retryMail.find((message) => message.to === "elaverixpartystudio@gmail.com");
    assert.ok(retried);
    assert.equal(retried?.subject.startsWith("[POSSIBLE DUPLICATE] "), true);
    assert.equal(retried?.text.startsWith(notice(uncertainOrder.number)), true);
    assert.equal(retried?.html?.startsWith(`<p>${notice(uncertainOrder.number)}</p>`), true);
    stopMailCapture();

    let failPlain = true;
    setMailDelivery(async () => {
      if (!failPlain) return;
      throw new Error("refused");
    });
    const plainOrder = await paidCake();
    getDb().prepare("DELETE FROM order_vendor_mail WHERE order_id = ? AND kind = 'auto'").run(plainOrder.id);
    await notifyPaidOrderMail(plainOrder.id, { paymentStatus: "paid" });
    const plainRow = getDb()
      .prepare("SELECT uncertain FROM order_vendor_mail WHERE order_id = ? AND vendor_id = 'elaverix' AND kind = 'decision'")
      .get(plainOrder.id) as { uncertain: number };
    assert.equal(plainRow.uncertain, 0);
    failPlain = false;
    setMailDelivery(async () => undefined);
    const plainMail = startMailCapture();
    await notifyPaidOrderMail(plainOrder.id, { paymentStatus: "paid" });
    const plainRetry = plainMail.find((message) => message.to === "elaverixpartystudio@gmail.com");
    assert.ok(plainRetry);
    assert.equal(plainRetry?.subject.includes("[POSSIBLE DUPLICATE]"), false);
    assert.equal(plainRetry?.text.includes("This may be a duplicate"), false);
    stopMailCapture();

    setMailDelivery(async () => undefined);
    const staleOrder = await paidCake();
    getDb().prepare("DELETE FROM order_vendor_mail WHERE order_id = ? AND kind = 'auto'").run(staleOrder.id);
    getDb()
      .prepare(
        "INSERT INTO order_vendor_mail (order_id, vendor_id, kind, sent_at, claimed_at, decision, fallback_reason) VALUES (?, 'elaverix', 'auto', NULL, ?, NULL, NULL)",
      )
      .run(staleOrder.id, Date.now() - 16 * 60 * 1000);
    const staleMail = startMailCapture();
    await notifyPaidOrderMail(staleOrder.id, { paymentStatus: "paid" });
    const staleRetry = staleMail.find((message) => message.to === "elaverixpartystudio@gmail.com");
    assert.ok(staleRetry);
    assert.equal(staleRetry?.subject.startsWith("[POSSIBLE DUPLICATE] "), true);
    stopMailCapture();
  } finally {
    setMailDelivery(null);
    setVendorRoutesForTest(null);
    if (previousKey === undefined) delete process.env.STRIPE_SECRET_KEY;
    else process.env.STRIPE_SECRET_KEY = previousKey;
    stopMailCapture();
  }
});
