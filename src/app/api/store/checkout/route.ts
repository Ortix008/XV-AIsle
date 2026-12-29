import { compareAtRejection } from "@/lib/honest-price";
import { referralFromCookieHeader } from "@/lib/referral";
import { attachReferrer } from "@/lib/server/money-flow";
import { allowClient } from "@/lib/server/rate-limit";
import { settleCheckoutSession } from "@/lib/server/ledger";
import { orderSummary } from "@/lib/server/order-summary";
import { buyerOrder } from "@/lib/server/order-view";
import { demoSeedEnabled } from "@/lib/server/starter-shelf";
import { checkoutFingerprint, reusableCheckoutUrl } from "@/lib/checkout-reuse";
import { attachStripeSession, createPendingOrder, createTestSkuPendingOrder, findRecentPendingCheckout, getListing, orderByStripeSession } from "@/lib/server/store";
import { createCheckoutSession, retrieveCheckoutSession, shopperCardCharge, stripeConfigured } from "@/lib/server/stripe";
import { checkoutCountyKey, floridaTaxLabel } from "@/lib/florida-tax";
import { isUnpaidStatus } from "@/lib/order-status";
import { QA_TEST_BANNER } from "@/lib/shelf-copy";
import { checkoutGate } from "@/lib/checkout-gate";
import { shopperSkuCheckoutRefused } from "@/lib/teak-buy";
import { assayCheckoutPaused } from "@/lib/assay-live";
import { ASSAY_PAUSED_CHECKOUT } from "@/lib/assay-records";
import { teakOrderBlock } from "@/lib/teak-order-lock";
import { shopperCheckoutClosed } from "@/lib/shop-checkout";
import { pricedOwnStoreCents } from "@/lib/priced-own-store";
import {
  ELAVERIX_RUSH_CENTS,
  ELAVERIX_RUSH_LINE_NAME,
  elaverixBySku,
  elaverixNeedsPersonalization,
  elaverixPersonalizationIssue,
  elaverixRushEligible,
  isElaverixSku,
  normalizeElaverixPersonalization,
} from "@/lib/elaverix";
import { elaverixRushEnabled } from "@/lib/server/elaverix-shelf";
import { getDb } from "@/lib/server/db";
import {
  isAndersonTeakSku,
  TEAK_EXCLUDED_ADDRESS,
  TEAK_PAYMENT_UNAVAILABLE_LINE,
  normalizeCountry,
  teakDestinationMessage,
  teakStreetLinesRefused,
} from "@/lib/teak-shopper-lines";
import {
  alpcourDestinationIssue,
  alpcourPhoneIssue,
  isAlpcourSku,
  normalizeUsPhone,
} from "@/lib/alpcour";
import { normalizeUsShipPlace } from "@/lib/us-region";
import { TEST_SKU_ID, TEST_SKU_ROBOTS_HEADER, isTestSkuId } from "@/lib/test-sku";

const PREVIEW_SESSION = /^cs_preview_[a-z0-9_]{1,80}$/;
const STRIPE_WAIT_MS = 4000;

function checkoutJson(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

function testBanner() {
  return shopperCardCharge() === "test" ? QA_TEST_BANNER : null;
}

function paidBody(order: NonNullable<ReturnType<typeof orderByStripeSession>>) {
  return checkoutJson({ kind: "order", order: buyerOrder(order), summary: orderSummary(order), testBanner: testBanner() });
}

/** A paid row already on file. Preview sessions still require DEMO_SEED. */
function paidOnFile(sessionId: string) {
  if (PREVIEW_SESSION.test(sessionId) && !demoSeedEnabled()) return null;
  const order = orderByStripeSession(sessionId);
  if (!order || isUnpaidStatus(order.status) || order.status === "test") return null;
  return order;
}

function retrieveWithTimeout(sessionId: string) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const pending = retrieveCheckoutSession(sessionId);
  void pending.catch(() => undefined);
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("Stripe did not answer.")), STRIPE_WAIT_MS);
    timer.unref();
  });
  return Promise.race([pending, timeout]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

export async function GET(request: Request) {
  if (checkoutGate.refused()) {
    return checkoutJson({ error: "Card checkout isn't open yet." }, 503);
  }
  const sessionId = new URL(request.url).searchParams.get("session_id");
  if (!sessionId) return checkoutJson({ error: "Missing checkout." }, 400);
  const recorded = paidOnFile(sessionId);
  if (recorded) return paidBody(recorded);
  if (!stripeConfigured()) {
    return checkoutJson({ error: "Stripe is not configured." }, 503);
  }
  try {
    const session = await retrieveWithTimeout(sessionId);
    if (session.metadata?.kind !== "order") {
      return checkoutJson({ error: "That checkout is not a store order." }, 400);
    }
    const settled = await settleCheckoutSession(session);
    if ("order" in settled && settled.order) {
      return checkoutJson({
        ...settled,
        order: buyerOrder(settled.order),
        summary: orderSummary(settled.order),
        testBanner: testBanner(),
      });
    }
    const paidAfter = paidOnFile(sessionId);
    if (paidAfter) return paidBody(paidAfter);
    if ("error" in settled && settled.error === "Payment is not complete.") {
      return checkoutJson({ pending: true }, 202);
    }
    return checkoutJson(settled);
  } catch {
    const paidAfter = paidOnFile(sessionId);
    if (paidAfter) return paidBody(paidAfter);
    return checkoutJson({ pending: true }, 202);
  }
}

type CheckoutBody = {
  productId?: string;
  qty?: number;
  variantId?: string;
  name?: string;
  email?: string;
  line1?: string;
  line2?: string;
  city?: string;
  region?: string;
  postal?: string;
  country?: string;
  county?: string;
  token?: string;
  personalization?: string;
  rush?: boolean;
  phone?: string;
};

function hiddenNotFound() {
  return new Response("Not found", {
    status: 404,
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "X-Robots-Tag": TEST_SKU_ROBOTS_HEADER,
      "Cache-Control": "no-store",
    },
  });
}

async function readCheckoutBody(request: Request): Promise<{ body: CheckoutBody | null; form: boolean }> {
  const type = request.headers.get("content-type") ?? "";
  if (type.includes("application/x-www-form-urlencoded") || type.includes("multipart/form-data")) {
    const form = await request.formData().catch(() => null);
    if (!form) return { body: null, form: true };
    const text = (key: string) => {
      const value = form.get(key);
      return typeof value === "string" ? value : undefined;
    };
    const qty = Number(text("qty") ?? "1");
    return {
      form: true,
      body: {
        productId: text("productId"),
        qty: Number.isFinite(qty) ? qty : undefined,
        variantId: text("variantId"),
        name: text("name"),
        email: text("email"),
        line1: text("line1"),
        line2: text("line2"),
        city: text("city"),
        region: text("region"),
        postal: text("postal"),
        country: text("country"),
        token: text("token"),
        personalization: text("personalization"),
        rush: text("rush") === "1" || text("rush") === "true" || text("rush") === "on",
        phone: text("phone"),
      },
    };
  }
  const body = (await request.json().catch(() => null)) as CheckoutBody | null;
  return { body, form: false };
}

function checkoutError(message: string, status: number, form: boolean) {
  if (form) {
    return new Response(message, {
      status,
      headers: { "content-type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
  return Response.json({ error: message }, { status });
}

export async function POST(request: Request) {
  const { body, form } = await readCheckoutBody(request);
  if (!allowClient(request, "checkout", 8, 10 * 60 * 1000)) {
    return checkoutError("Too many checkout tries. Wait a few minutes.", 429, form);
  }
  const testSku = isTestSkuId(body?.productId);
  const refused = shopperSkuCheckoutRefused({ productId: body?.productId, token: body?.token });
  if (refused) {
    if (testSku) return hiddenNotFound();
    if (assayCheckoutPaused(body?.productId)) {
      return Response.json({ error: ASSAY_PAUSED_CHECKOUT }, { status: 409 });
    }
    return Response.json({ error: "Card checkout isn't open yet." }, { status: 503 });
  }
  const productId = body?.productId;
  if (!body || !productId) return checkoutError("Choose a product.", 400, form);
  if (form && !testSku) return checkoutError("Choose a product.", 400, form);
  if (!testSku) {
    const teak = teakOrderBlock(productId);
    if (teak) return checkoutError(teak, 409, form);
    const teakSku = isAndersonTeakSku(productId);
    const alpcourSku = isAlpcourSku(productId);
    const line1 = typeof body.line1 === "string" ? body.line1 : "";
    const line2 = typeof body.line2 === "string" ? body.line2 : "";
    const destination = teakSku
      ? teakStreetLinesRefused([line1, line2])
        ? TEAK_EXCLUDED_ADDRESS
        : teakDestinationMessage(body.country ?? "US", body.region ?? "", body.postal ?? "", "")
      : alpcourSku
        ? alpcourDestinationIssue({
            country: body.country ?? "US",
            region: body.region ?? "",
            postal: body.postal ?? "",
            line1,
            line2,
          })
        : null;
    if (destination) return checkoutError(destination, 400, form);
    const phoneIssue = alpcourPhoneIssue(typeof body.phone === "string" ? body.phone : "", alpcourSku);
    if (phoneIssue) return checkoutError(phoneIssue, 400, form);
    if (!shopperCardCharge()) {
      console.error("Card checkout refused because card payment is not available.");
      return checkoutError(TEAK_PAYMENT_UNAVAILABLE_LINE, 503, form);
    }
    const compareAt = compareAtRejection(body);
    if (compareAt) return checkoutError(compareAt, 400, form);
    const pricedOwnStore = pricedOwnStoreCents(productId) != null;
    if (shopperCheckoutClosed(getListing(productId)) || (!pricedOwnStore && checkoutGate.refused())) {
      return checkoutError("That page is not on the store.", 400, form);
    }
  }
  const ship = {
    name: body.name ?? "",
    email: body.email ?? "",
    line1: body.line1 ?? "",
    city: body.city ?? "",
    region: body.region ?? "",
    postal: body.postal ?? "",
    country: body.country ?? "US",
    county: body.county,
    phone: isAlpcourSku(productId) ? normalizeUsPhone(typeof body.phone === "string" ? body.phone : "") : null,
  };
  const place = normalizeUsShipPlace(ship.city, ship.region, ship.postal);
  const elaverix = elaverixBySku(productId);
  const needsPersonalization = elaverixNeedsPersonalization(productId);
  const personalizationIssue = elaverixPersonalizationIssue(
    typeof body.personalization === "string" ? body.personalization : "",
    needsPersonalization,
  );
  if (personalizationIssue) return checkoutError(personalizationIssue, 400, form);
  const personalization = needsPersonalization
    ? normalizeElaverixPersonalization(typeof body.personalization === "string" ? body.personalization : "")
    : null;
  const rushOn = Boolean(elaverix && elaverixRushEligible(productId) && elaverixRushEnabled(getDb()) && body.rush === true);
  const rushCents = rushOn ? ELAVERIX_RUSH_CENTS : 0;
  const fingerprint = checkoutFingerprint({
    qty: body.qty ?? 1,
    variantId: typeof body.variantId === "string" ? body.variantId : null,
    name: ship.name,
    line1: ship.line1,
    city: place.city,
    region: place.region,
    postal: ship.postal,
    country: normalizeCountry(ship.country.trim() || "US"),
    county: checkoutCountyKey(ship.postal, ship.county),
    personalization,
    rush: rushOn,
    phone: isAlpcourSku(productId) ? ship.phone : null,
  });
  if (body.email && productId) {
    const prior = findRecentPendingCheckout(body.email, productId, fingerprint);
    if (prior?.stripeSessionId) {
      try {
        const open = await retrieveCheckoutSession(prior.stripeSessionId);
        const again = reusableCheckoutUrl(prior, open, Date.now());
        if (again) {
          if (form) return Response.redirect(again, 303);
          return Response.json({ url: again });
        }
      } catch (error) {
        console.error("checkout reuse lookup failed", error instanceof Error ? error.message : "lookup");
      }
    }
  }
  if (testSku && !shopperCardCharge()) {
    console.error("Card checkout refused because card payment is not available.");
    return checkoutError(TEAK_PAYMENT_UNAVAILABLE_LINE, 503, form);
  }
  const created = testSku
    ? createTestSkuPendingOrder({ qty: body.qty ?? 1, ship })
    : createPendingOrder({
        productId,
        qty: body.qty ?? 1,
        variantId: typeof body.variantId === "string" ? body.variantId : null,
        ship,
        personalization,
        rush: rushOn,
        rushCents,
      });
  if ("error" in created) return checkoutError(created.error ?? "That page is not on the store.", 400, form);
  attachReferrer(created.order.id, referralFromCookieHeader(request.headers.get("cookie")));
  try {
    const session = await createCheckoutSession({
      kind: "order",
      accountId: created.order.accountId,
      orderId: created.order.id,
      transferGroup: created.order.transferGroup ?? undefined,
      name: created.listing.title,
      amountCents: created.listing.priceCents,
      quantity: created.order.qty,
      ...(testSku ? { sku: TEST_SKU_ID } : {}),
      customerEmail: created.order.email,
      ...(created.order.rushCents
        ? { rushLine: { name: ELAVERIX_RUSH_LINE_NAME, amountCents: created.order.rushCents } }
        : {}),
      ...(created.order.taxCents && created.order.shipCounty
        ? { taxLine: { name: floridaTaxLabel(created.order.shipCounty), amountCents: created.order.taxCents } }
        : {}),
      ...(isElaverixSku(created.listing.productId)
        ? {
            personalization: created.order.personalization ?? "",
            rush: created.order.rush,
            seller: "elaverix",
          }
        : {}),
      prefilledShipping: {
        name: created.order.customerName,
        line1: created.order.shipLine1,
        line2: "",
        city: created.order.shipCity,
        state: created.order.shipRegion,
        postal: created.order.shipPostal,
        country: created.order.shipCountry,
      },
      successPath: `/shop/return?token=${encodeURIComponent(created.receiptToken)}&session_id={CHECKOUT_SESSION_ID}`,
      cancelPath: testSku ? "/shop" : `/shop/${created.listing.productId}?canceled=${encodeURIComponent(created.order.id)}`,
    });
    if (!session.url || !session.id) {
      return checkoutError("Stripe did not return a checkout page.", 502, form);
    }
    attachStripeSession(created.order.id, session.id);
    if (form) return Response.redirect(session.url, 303);
    return Response.json({ url: session.url });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Checkout did not open.";
    return Response.json({ error: message }, { status: 502 });
  }
}
