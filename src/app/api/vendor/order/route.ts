import { VENDOR_ORDER_LINK_INVALID } from "@/lib/vendor-order-link";
import { postOriginAllowed } from "@/lib/server/same-origin";
import { appOrigin } from "@/lib/server/stripe";
import { confirmVendorOrderLink, trackVendorOrderLink, viewVendorOrderLink } from "@/lib/server/vendor-order-link";

export const dynamic = "force-dynamic";

function privateHeaders() {
  return {
    "Cache-Control": "no-store",
    "Referrer-Policy": "no-referrer",
    "X-Robots-Tag": "noindex, nofollow",
  };
}

function redirectBack(token: string) {
  const url = new URL("/vendor/order", `${appOrigin()}/`);
  url.searchParams.set("token", token);
  return Response.redirect(url, 303);
}

async function readBody(request: Request) {
  const type = request.headers.get("content-type") ?? "";
  if (type.includes("application/json")) {
    const body = (await request.json().catch(() => null)) as
      | { token?: string; action?: string; carrier?: string; tracking?: string }
      | null;
    return {
      token: body?.token ?? "",
      action: body?.action ?? "",
      carrier: body?.carrier ?? "",
      tracking: body?.tracking ?? "",
    };
  }
  const form = await request.formData().catch(() => null);
  return {
    token: String(form?.get("token") ?? ""),
    action: String(form?.get("action") ?? ""),
    carrier: String(form?.get("carrier") ?? ""),
    tracking: String(form?.get("tracking") ?? ""),
  };
}

/** GET must not change order state. Mail scanners prefetch links. */
export function GET() {
  return new Response(VENDOR_ORDER_LINK_INVALID, { status: 405, headers: privateHeaders() });
}

export async function POST(request: Request) {
  if (!postOriginAllowed(request)) {
    return Response.json({ error: VENDOR_ORDER_LINK_INVALID }, { status: 403, headers: privateHeaders() });
  }
  const body = await readBody(request);
  if (!viewVendorOrderLink(body.token)) {
    return Response.json({ error: VENDOR_ORDER_LINK_INVALID }, { status: 404, headers: privateHeaders() });
  }
  if (body.action === "confirm") {
    const result = confirmVendorOrderLink(body.token);
    if (!result.ok) {
      return Response.json({ error: result.error }, { status: 404, headers: privateHeaders() });
    }
    if ((request.headers.get("content-type") ?? "").includes("application/json")) {
      return Response.json({ ok: true }, { headers: privateHeaders() });
    }
    return redirectBack(body.token);
  }
  if (body.action === "track") {
    const result = await trackVendorOrderLink(body.token, body.carrier, body.tracking);
    if (!result.ok) {
      const status = result.error === VENDOR_ORDER_LINK_INVALID ? 404 : 400;
      return Response.json({ error: result.error }, { status, headers: privateHeaders() });
    }
    if ((request.headers.get("content-type") ?? "").includes("application/json")) {
      return Response.json({ ok: true }, { headers: privateHeaders() });
    }
    return redirectBack(body.token);
  }
  return Response.json({ error: VENDOR_ORDER_LINK_INVALID }, { status: 400, headers: privateHeaders() });
}
