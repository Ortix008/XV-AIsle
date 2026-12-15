import { isStripeCheckoutUrl } from "./checkout-url";

/** An open Checkout session from the last 10 minutes can be shown again. */
export const CHECKOUT_REUSE_MS = 10 * 60 * 1000;

export function reusableCheckoutUrl(
  order: { status: string; createdAt: number; stripeSessionId: string | null },
  session: { url: string | null; status: string | null; expires_at?: number | null } | null,
  now: number,
) {
  if (order.status !== "pending" || !order.stripeSessionId) return null;
  if (now - order.createdAt > CHECKOUT_REUSE_MS || now < order.createdAt) return null;
  if (!session?.url || !isStripeCheckoutUrl(session.url)) return null;
  if (session.status !== "open") return null;
  if (typeof session.expires_at === "number" && session.expires_at * 1000 <= now) return null;
  return session.url;
}
