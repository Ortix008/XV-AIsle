import { checkoutGate } from "@/lib/checkout-gate";
import { checkoutOpen } from "@/lib/shop-buying";
import { pricedOwnStoreCents } from "@/lib/priced-own-store";
import { teakOrderBlock } from "@/lib/teak-order-lock";
import { evaluateStock } from "@/lib/server/inventory";
import { allowClient } from "@/lib/server/rate-limit";
import { shopperCardCharge } from "@/lib/server/stripe";

const CLOSED = { error: "Card checkout isn't open yet." };

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    productId?: string;
    variantId?: string;
    qty?: number;
  } | null;
  const pricedOwnStore = pricedOwnStoreCents(body?.productId) != null;
  if (pricedOwnStore) {
    if (!checkoutOpen() || shopperCardCharge() == null) {
      return Response.json(CLOSED, { status: 503 });
    }
  } else if (checkoutGate.refused()) {
    return Response.json(CLOSED, { status: 503 });
  }
  if (!allowClient(request, "cart", 30, 10 * 60 * 1000)) {
    return Response.json({ error: "Too many checkout tries. Wait a few minutes." }, { status: 429 });
  }
  if (!body?.productId) return Response.json({ error: "Choose a product." }, { status: 400 });
  const teak = teakOrderBlock(body.productId);
  if (teak) return Response.json({ error: teak }, { status: 409 });
  const gate = evaluateStock({
    productId: body.productId,
    variantId: typeof body.variantId === "string" ? body.variantId : null,
    qty: body.qty ?? 1,
  });
  if (!gate.ok) return Response.json({ error: gate.error }, { status: 400 });
  return Response.json({ ok: true, qty: gate.qty });
}
