import { timingSafeEqual } from "node:crypto";
import type { Metadata } from "next";

/** Hidden live-checkout row. Not a catalog product. */
export const TEST_SKU_ID = "XV-TEST-1";
export const TEST_SKU_TITLE = "Checkout test item";
export const TEST_SKU_PRICE_CENTS = 100;
export const TEST_SKU_SHIPPING_CENTS = 0;
export const TEST_SKU_MIN_TOKEN_LENGTH = 24;

const COMPARE_BYTES = 256;

export function isTestSkuId(productId: string | null | undefined) {
  return productId === TEST_SKU_ID;
}

/** A /t path whose percent-encoding is not a token. The page must 404, not 500. */
export function malformedTestSkuPath(pathname: string) {
  if (pathname !== "/t" && !pathname.startsWith("/t/")) return false;
  try {
    decodeURIComponent(pathname);
    return false;
  } catch {
    return true;
  }
}

/** Path tokens are decoded once. A broken escape is not a token. */
export function decodeTestSkuToken(raw: string) {
  try {
    return decodeURIComponent(raw);
  } catch {
    return null;
  }
}

/**
 * Active only when TEST_SKU_ENABLED is exactly "1" and TEST_SKU_TOKEN is at least 24 characters.
 * The token is read from the environment. It is never stored in source.
 */
export function testSkuConfigured(env: NodeJS.ProcessEnv = process.env) {
  return env.TEST_SKU_ENABLED === "1" && (env.TEST_SKU_TOKEN?.length ?? 0) >= TEST_SKU_MIN_TOKEN_LENGTH;
}

/** Constant-time token check. A short, missing, or mismatched token is false. */
export function testSkuTokenMatches(presented: string | null | undefined, env: NodeJS.ProcessEnv = process.env) {
  const expected = env.TEST_SKU_TOKEN ?? "";
  const raw = typeof presented === "string" ? presented : "";
  const candidate = raw.length > COMPARE_BYTES ? raw.slice(0, COMPARE_BYTES) : raw;
  const expectedBuf = Buffer.from(expected);
  const candidateBuf = Buffer.from(candidate);
  const width = Math.max(expectedBuf.length, candidateBuf.length, 1);
  const left = Buffer.alloc(width);
  const right = Buffer.alloc(width);
  expectedBuf.copy(left);
  candidateBuf.copy(right);
  const equal = timingSafeEqual(left, right);
  return (
    equal &&
    raw.length === expected.length &&
    raw.length <= COMPARE_BYTES &&
    expected.length >= TEST_SKU_MIN_TOKEN_LENGTH &&
    env.TEST_SKU_ENABLED === "1"
  );
}

/** The hidden page and its checkout are open only for this SKU with a matching token. */
export function testSkuCheckoutOpen(
  productId: string | null | undefined,
  token: string | null | undefined,
  env: NodeJS.ProcessEnv = process.env,
) {
  return isTestSkuId(productId) && testSkuTokenMatches(token, env);
}

/** Page metadata: noindex, nofollow, no canonical, no Open Graph. */
export function testSkuPageMetadata(): Metadata {
  return {
    title: { absolute: TEST_SKU_TITLE },
    robots: { index: false, follow: false },
  };
}

export const TEST_SKU_ROBOTS_HEADER = "noindex, nofollow";
