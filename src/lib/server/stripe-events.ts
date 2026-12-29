import { accountIdByStripe, markMember, setMembershipInactive } from "./accounts";
import { disableConnected, refreshConnected } from "./connect";
import { changed, getDb } from "./db";
import { releaseHeldStock } from "./inventory";
import { isUnpaidStatus } from "../order-status";
import { orderChargeCents } from "../order-total";
import {
  applyDisputeClosed,
  applyDisputeOpened,
  applyRefund,
  setReview,
  settleCheckoutSession,
} from "./ledger";
import { sendOpsAlert } from "./order-mail";
import { expirePendingCheckout, getOrder } from "./store";
import { retrieveCheckoutSession, retrieveSubscription, verifyStripeSignature, type StripeSubscription } from "./stripe";

const PLATFORM_EVENTS = [
  "checkout.session.completed",
  "checkout.session.async_payment_succeeded",
  "checkout.session.expired",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "invoice.paid",
  "invoice.payment_failed",
  "charge.refunded",
  "charge.dispute.created",
  "charge.dispute.closed",
  "review.opened",
  "review.closed",
] as const;

const CONNECT_EVENTS = ["account.updated", "v2.core.account.updated", "account.application.deauthorized"] as const;

const HANDLED = [...PLATFORM_EVENTS, ...CONNECT_EVENTS] as const;

export type StripeEventScope = "platform" | "connect";

type HandledEvent = (typeof HANDLED)[number];

function isHandled(type: string): type is HandledEvent {
  return (HANDLED as readonly string[]).includes(type);
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function text(record: Record<string, unknown> | null, key: string) {
  const value = record?.[key];
  return typeof value === "string" ? value : null;
}

function whole(record: Record<string, unknown> | null, key: string) {
  const value = record?.[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function metadata(record: Record<string, unknown> | null, key: string) {
  const bag = asRecord(record?.metadata);
  return text(bag, key);
}

function eventObject(event: Record<string, unknown>) {
  return asRecord(asRecord(event.data)?.object);
}

function beginEvent(id: string, type: string) {
  const db = getDb();
  const existing = db.prepare("SELECT status, created_at FROM stripe_events WHERE id = ?").get(id) as
    | { status: string; created_at: number }
    | undefined;
  if (existing?.status === "processed") return "duplicate" as const;
  if (existing?.status === "processing" && Date.now() - existing.created_at < 2 * 60 * 1000) {
    return "duplicate" as const;
  }
  if (existing) db.prepare("DELETE FROM stripe_events WHERE id = ?").run(id);
  db.prepare("INSERT INTO stripe_events (id, type, status, created_at) VALUES (?, ?, 'processing', ?)").run(
    id,
    type,
    Date.now(),
  );
  return "new" as const;
}

function finishEvent(id: string) {
  changed(getDb().prepare("UPDATE stripe_events SET status = 'processed' WHERE id = ?").run(id));
}

function forgetEvent(id: string) {
  getDb().prepare("DELETE FROM stripe_events WHERE id = ?").run(id);
}

function accountIdFrom(record: Record<string, unknown>) {
  return (
    metadata(record, "account_id") ??
    accountIdByStripe({
      customerId: text(record, "customer"),
      subscriptionId: text(record, "id"),
    })
  );
}

const SUBSCRIPTION_STATUSES = [
  "active",
  "trialing",
  "past_due",
  "unpaid",
  "paused",
  "incomplete",
  "canceled",
  "incomplete_expired",
] as const;

type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number];

function isSubscriptionStatus(value: string): value is SubscriptionStatus {
  return (SUBSCRIPTION_STATUSES as readonly string[]).includes(value);
}

function applySubscription(record: Record<string, unknown>) {
  const accountId = accountIdFrom(record);
  const status = text(record, "status") ?? "";
  if (!accountId) return;
  const customerId = text(record, "customer");
  const subscriptionId = text(record, "id");
  if (!isSubscriptionStatus(status)) {
    setMembershipInactive(accountId, "past_due", customerId, subscriptionId);
    return;
  }
  switch (status) {
    case "active":
      markMember(accountId, customerId, subscriptionId, "active");
      return;
    case "trialing":
      markMember(accountId, customerId, subscriptionId, "trialing");
      return;
    case "past_due":
    case "unpaid":
    case "paused":
    case "incomplete":
      setMembershipInactive(accountId, "past_due", customerId, subscriptionId);
      return;
    case "canceled":
    case "incomplete_expired":
      setMembershipInactive(accountId, "canceled", customerId, subscriptionId);
      return;
    default: {
      const _never: never = status;
      setMembershipInactive(accountId, "past_due", customerId, subscriptionId);
      return _never;
    }
  }
}

function subscriptionRecord(subscription: StripeSubscription): Record<string, unknown> {
  return {
    id: subscription.id,
    status: subscription.status ?? "",
    customer: subscription.customer ?? null,
    metadata: subscription.metadata ?? {},
  };
}

function connectedAccountId(event: Record<string, unknown>) {
  return text(asRecord(event.related_object), "id") ?? text(eventObject(event), "id") ?? text(event, "account");
}

async function applyLiveSubscription(subscriptionId: string) {
  applySubscription(subscriptionRecord(await retrieveSubscription(subscriptionId)));
}

async function dispatch(type: HandledEvent, event: Record<string, unknown>) {
  switch (type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded": {
      const id = text(eventObject(event), "id");
      if (!id) return;
      const session = await retrieveCheckoutSession(id);
      const settled = await settleCheckoutSession(session);
      if ("error" in settled && settled.error === "The paid amount does not match this order.") {
        const orderId = session.metadata?.order_id;
        const order = orderId ? getOrder(orderId) : null;
        const expected = order ? orderChargeCents(order.amountCents, order.taxCents, order.rushCents) : null;
        const paid = session.amount_total;
        const alreadyPaid = order != null && !isUnpaidStatus(order.status);
        const outcome = alreadyPaid
          ? "The order was already paid; no change made."
          : "The order was not marked paid.";
        console.error(
          `Paid amount does not match order ${order?.number ?? orderId ?? "unknown"}. Expected ${expected ?? "unknown"} cents, Stripe reported ${paid ?? "unknown"} cents. ${outcome}`,
        );
        if (order) {
          await sendOpsAlert({
            kind: "amount-mismatch",
            orderId: order.id,
            number: order.number,
            title: order.title ?? "Order",
            sku: order.sku ?? order.productId,
            qty: order.qty,
            supplierOrderUrl: null,
            expectedCents: expected,
            paidCents: paid,
            alreadyPaid,
          });
        }
      }
      return;
    }
    case "checkout.session.expired": {
      const orderId = metadata(eventObject(event), "order_id");
      if (orderId) {
        releaseHeldStock(orderId);
        expirePendingCheckout(orderId);
      }
      return;
    }
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted": {
      const subscriptionId = text(eventObject(event), "id");
      if (!subscriptionId) return;
      await applyLiveSubscription(subscriptionId);
      return;
    }
    case "invoice.paid":
    case "invoice.payment_failed": {
      const invoice = eventObject(event);
      if (!invoice) return;
      const subscriptionId =
        text(invoice, "subscription") ?? text(asRecord(asRecord(invoice.parent)?.subscription_details), "subscription");
      if (!subscriptionId) return;
      await applyLiveSubscription(subscriptionId);
      return;
    }
    case "charge.refunded": {
      const charge = eventObject(event);
      if (!charge) return;
      await applyRefund({
        chargeId: text(charge, "id"),
        paymentIntentId: text(charge, "payment_intent"),
        amountRefunded: whole(charge, "amount_refunded") ?? 0,
        gross: whole(charge, "amount") ?? 0,
        eventKey: text(event, "id") ?? "refund",
      });
      return;
    }
    case "charge.dispute.created": {
      const dispute = eventObject(event);
      if (!dispute) return;
      await applyDisputeOpened({
        chargeId: text(dispute, "charge"),
        paymentIntentId: text(dispute, "payment_intent"),
        amount: whole(dispute, "amount") ?? 0,
        disputeId: text(dispute, "id") ?? text(event, "id") ?? "dispute",
      });
      return;
    }
    case "charge.dispute.closed": {
      const dispute = eventObject(event);
      if (!dispute) return;
      await applyDisputeClosed({
        chargeId: text(dispute, "charge"),
        paymentIntentId: text(dispute, "payment_intent"),
        status: text(dispute, "status") ?? "lost",
        disputeId: text(dispute, "id") ?? text(event, "id") ?? "dispute",
        amount: whole(dispute, "amount") ?? 0,
      });
      return;
    }
    case "review.opened":
    case "review.closed": {
      const review = eventObject(event);
      if (!review) return;
      setReview(text(review, "charge"), text(review, "payment_intent"), type === "review.opened");
      return;
    }
    case "account.updated":
    case "v2.core.account.updated": {
      const accountId = connectedAccountId(event);
      if (!accountId) return;
      await refreshConnected(accountId);
      return;
    }
    case "account.application.deauthorized": {
      const accountId = text(event, "account") ?? connectedAccountId(event);
      if (!accountId) return;
      disableConnected(accountId);
      return;
    }
    default: {
      const _never: never = type;
      return _never;
    }
  }
}

export async function acceptStripeEvent(
  raw: string,
  header: string | null,
  secret: string | undefined,
  scope: StripeEventScope = "platform",
) {
  if (!secret) return { status: 503 as const, body: { error: "Stripe webhook secret is not set." } };
  if (!verifyStripeSignature(raw, header, secret)) {
    return { status: 400 as const, body: { error: "Stripe signature did not match." } };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw) as unknown;
  } catch {
    return { status: 400 as const, body: { error: "Stripe did not send a readable event." } };
  }
  const event = asRecord(parsed);
  const id = text(event, "id");
  const type = text(event, "type");
  if (!event || !id || !type) return { status: 400 as const, body: { error: "Stripe event was incomplete." } };
  if (beginEvent(id, type) === "duplicate") return { status: 200 as const, body: { received: true, duplicate: true } };
  const allowed = scope === "connect" ? CONNECT_EVENTS : PLATFORM_EVENTS;
  const onConnectedAccount = typeof event.account === "string" && event.account.length > 0;
  try {
    if (!(allowed as readonly string[]).includes(type) || (scope === "platform" && onConnectedAccount)) {
      finishEvent(id);
      return { status: 200 as const, body: { received: true, ignored: true } };
    }
    if (isHandled(type)) await dispatch(type, event);
    finishEvent(id);
    return { status: 200 as const, body: { received: true } };
  } catch (error) {
    forgetEvent(id);
    const message = error instanceof Error ? error.message : "Stripe event failed.";
    return { status: 500 as const, body: { error: message } };
  }
}
