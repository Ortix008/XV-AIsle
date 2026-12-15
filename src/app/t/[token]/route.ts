import { TEST_SKU_ID, TEST_SKU_PRICE_CENTS, TEST_SKU_ROBOTS_HEADER, TEST_SKU_TITLE, testSkuTokenMatches } from "@/lib/test-sku";

export const dynamic = "force-dynamic";

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function notFound() {
  return new Response("Not found", {
    status: 404,
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "X-Robots-Tag": TEST_SKU_ROBOTS_HEADER,
      "Cache-Control": "no-store",
    },
  });
}

export async function GET(_request: Request, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  const presented = decodeURIComponent(token);
  if (!testSkuTokenMatches(presented)) return notFound();
  const hiddenToken = escapeHtml(presented);
  const dollars = (TEST_SKU_PRICE_CENTS / 100).toFixed(2);
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="robots" content="noindex, nofollow">
<title>${TEST_SKU_TITLE}</title>
</head>
<body>
<main>
<h1>${TEST_SKU_TITLE}</h1>
<p>$${dollars}</p>
<form method="post" action="/api/store/checkout">
<input type="hidden" name="productId" value="${TEST_SKU_ID}">
<input type="hidden" name="token" value="${hiddenToken}">
<input type="hidden" name="qty" value="1">
<label>Name <input name="name" autocomplete="name" required></label>
<label>Email <input name="email" type="email" autocomplete="email" required></label>
<label>Street <input name="line1" autocomplete="address-line1" required></label>
<label>City <input name="city" autocomplete="address-level2" required></label>
<label>State <input name="region" autocomplete="address-level1" required></label>
<label>Postal code <input name="postal" autocomplete="postal-code" required></label>
<label>County <input name="county" autocomplete="off"></label>
<button type="submit">Buy</button>
</form>
</main>
</body>
</html>`;
  return new Response(html, {
    status: 200,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "X-Robots-Tag": TEST_SKU_ROBOTS_HEADER,
      "Cache-Control": "no-store",
    },
  });
}
