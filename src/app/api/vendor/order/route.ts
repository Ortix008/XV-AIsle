import {
  VENDOR_ORDER_LINK_INVALID,
  type VendorOrderLinkErrorCode,
} from "@/lib/vendor-order-link";
import { postOriginAllowed } from "@/lib/server/same-origin";
import { appOrigin } from "@/lib/server/stripe";
import { confirmVendorOrderLink, trackVendorOrderLink, viewVendorOrderLink } from "@/lib/server/vendor-order-link";

export const dynamic = "force-dynamic";

function privateHeaders() {
  return {
    "Cache-Control": "no-store",
    "Referrer-Policy": "same-origin",
    "X-Robots-Tag": "noindex, nofollow",
  };
}

function isFormPost(request: Request) {
  return !(request.headers.get("content-type") ?? "").includes("application/json");
}

function asString(value: unknown) {
  return typeof value === "string" ? value : "";
}

function redirectBack(token: string, error?: VendorOrderLinkErrorCode) {
  const url = new URL("/vendor/order", `${appOrigin()}/`);
  if (token) url.searchParams.set("token", token);
  if (error) url.searchParams.set("error", error);
  return Response.redirect(url, 303);
}

function fail(request: Request, token: string, code: VendorOrderLinkErrorCode, status: number) {
  if (isFormPost(request)) return redirectBack(token, code);
  return Response.json({ error: VENDOR_ORDER_LINK_INVALID }, { status, headers: privateHeaders() });
}

async function readBody(request: Request) {
  const type = request.headers.get("content-type") ?? "";
  if (type.includes("application/json")) {
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    return {
      token: asString(body?.token),
      action: asString(body?.action),
      carrier: asString(body?.carrier),
      tracking: asString(body?.tracking),
    };
  }
  const form = await request.formData().catch(() => null);
  return {
    token: asString(form?.get("token")),
    action: asString(form?.get("action")),
    carrier: asString(form?.get("carrier")),
    tracking: asString(form?.get("tracking")),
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
    return fail(request, body.token, "invalid", 404);
  }
  if (body.action === "confirm") {
    const result = confirmVendorOrderLink(body.token);
    if (!result.ok) {
      return fail(request, body.token, result.code, 404);
    }
    if (!isFormPost(request)) {
      return Response.json({ ok: true }, { headers: privateHeaders() });
    }
    return redirectBack(body.token);
  }
  if (body.action === "track") {
    const result = await trackVendorOrderLink(body.token, body.carrier, body.tracking);
    if (!result.ok) {
      const status = result.code === "invalid" ? 404 : 400;
      return fail(request, body.token, result.code, status);
    }
    if (!isFormPost(request)) {
      return Response.json({ ok: true }, { headers: privateHeaders() });
    }
    return redirectBack(body.token);
  }
  return fail(request, body.token, "invalid", 400);
}
