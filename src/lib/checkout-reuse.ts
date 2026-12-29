import { createHash } from "node:crypto";
import { isStripeCheckoutUrl } from "./checkout-url";

/** An open Checkout session from the last 10 minutes can be shown again. */
export const CHECKOUT_REUSE_MS = 10 * 60 * 1000;

export function checkoutFingerprint(input: {
  qty: number;
  variantId?: string | null;
  name: string;
  line1: string;
  city: string;
  region: string;
  postal: string;
  country: string;
  county?: string | null;
  personalization?: string | null;
  rush?: boolean | null;
  phone?: string | null;
}) {
  const payload: Record<string, string | number | boolean | null> = {
    qty: input.qty,
    variantId: input.variantId?.trim() || null,
    name: input.name.trim().replace(/\s+/g, " "),
    line1: input.line1.trim().replace(/\s+/g, " "),
    city: input.city.trim().replace(/\s+/g, " "),
    region: input.region.trim().replace(/\s+/g, " "),
    postal: input.postal.trim().replace(/[\s-]/g, ""),
    country: input.country.trim().toUpperCase(),
    county: input.county?.trim().toUpperCase() || null,
    personalization: input.personalization?.trim() || null,
    rush: input.rush === true,
  };
  if (input.phone) payload.phone = input.phone.trim();
  return createHash("sha256").update(JSON.stringify(payload)).digest("hex");
}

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
