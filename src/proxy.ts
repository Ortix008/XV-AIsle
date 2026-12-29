import { NextResponse, type NextRequest } from "next/server";
import { ACCOUNT_CACHE_CONTROL } from "@/lib/account-cache";
import { bindProxyTraffic } from "@/lib/agent-request";
import { REFERRAL_COOKIE, referralId } from "@/lib/referral";
import { accountFromToken } from "@/lib/server/accounts";
import { entryRedirect } from "@/lib/server/entry-gate";
import { postOriginAllowed } from "@/lib/server/same-origin";
import { SESSION_COOKIE } from "@/lib/server/session-cookie";
import { malformedTestSkuPath } from "@/lib/test-sku";

function withReferral(response: NextResponse, request: NextRequest) {
  const ref = referralId(request.nextUrl.searchParams.get("ref"));
  if (!ref) return response;
  response.cookies.set(REFERRAL_COOKIE, ref, {
    httpOnly: true,
    sameSite: "lax",
    secure: request.nextUrl.protocol === "https:",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return response;
}

function withSecurity(response: NextResponse, request: NextRequest) {
  if (process.env.NODE_ENV === "production") {
    response.headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }
  const path = request.nextUrl.pathname;
  if (path === "/reset" || path.startsWith("/reset/")) {
    response.headers.set("Referrer-Policy", "no-referrer");
  }
  if (path === "/vendor" || path.startsWith("/vendor/")) {
    response.headers.set("Referrer-Policy", "no-referrer");
    response.headers.set("Cache-Control", "no-store");
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }
  return response;
}

function homeRedirect(request: NextRequest) {
  const url = request.nextUrl.clone();
  url.pathname = "/";
  url.search = "";
  return withSecurity(withReferral(NextResponse.redirect(url, 307), request), request);
}

function signInRedirect(request: NextRequest, nextPath: string) {
  const url = request.nextUrl.clone();
  url.pathname = "/sign-in";
  url.search = "";
  url.searchParams.set("next", nextPath);
  return withSecurity(withReferral(NextResponse.redirect(url, 307), request), request);
}

export function proxy(request: NextRequest) {
  bindProxyTraffic(request.headers.get("user-agent") ?? "", request.nextUrl.pathname);
  let pathname = request.nextUrl.pathname;
  try {
    pathname = new URL(request.url).pathname;
  } catch {
    return new NextResponse("Not found", { status: 404 });
  }
  if (malformedTestSkuPath(pathname)) return new NextResponse("Not found", { status: 404 });
  if (!postOriginAllowed(request)) {
    return withSecurity(NextResponse.json({}, { status: 403 }), request);
  }
  if (pathname === "/assay/") {
    const url = new URL(request.url);
    url.pathname = "/assay";
    return withSecurity(withReferral(NextResponse.rewrite(url), request), request);
  }
  if (pathname.length > 1 && pathname.endsWith("/")) {
    const url = new URL(request.url);
    url.pathname = pathname.replace(/\/+$/, "") || "/";
    return withSecurity(withReferral(NextResponse.redirect(url, 308), request), request);
  }
  const path = request.nextUrl.pathname;
  if (path === "/account" || path === "/sign-in") {
    const token = request.cookies.get(SESSION_COOKIE)?.value;
    const dest = entryRedirect(path, accountFromToken(token));
    if (dest) {
      const url = request.nextUrl.clone();
      url.pathname = dest;
      url.search = "";
      const response = withSecurity(withReferral(NextResponse.redirect(url), request), request);
      if (path === "/account") response.headers.set("Cache-Control", ACCOUNT_CACHE_CONTROL);
      return response;
    }
  }
  if (path === "/desk") {
    const token = request.cookies.get(SESSION_COOKIE)?.value;
    const account = accountFromToken(token);
    if (!account) return signInRedirect(request, path);
    if (account.role !== "admin" || !account.emailVerified) return homeRedirect(request);
  }
  const response = withSecurity(withReferral(NextResponse.next(), request), request);
  if (path === "/account") response.headers.set("Cache-Control", ACCOUNT_CACHE_CONTROL);
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|.*\\.(?:png|jpg|jpeg|webp|svg|ico)$).*)"],
};
