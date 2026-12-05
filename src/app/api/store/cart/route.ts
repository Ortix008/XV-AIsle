import { checkoutGate } from "@/lib/checkout-gate";
import { teakOrderBlock } from "@/lib/teak-order-lock";
import { evaluateStock } from "@/lib/server/inventory";
import { allowClient } from "@/lib/server/rate-limit";

export async function POST(request: Request) {
  if (checkoutGate.refused()) {
    return Response.json({ error: "Card checkout isn't open yet." }, { status: 503 });
  }
  if (!allowClient(request, "cart", 30, 10 * 60 * 1000)) {
    return Response.json({ error: "Too many checkout tries. Wait a few minutes." }, { status: 429 });
  }
  const body = (await request.json().catch(() => null)) as {
    productId?: string;
    variantId?: string;
    qty?: number;
  } | null;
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
