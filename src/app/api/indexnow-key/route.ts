import { indexNowKeyBody } from "@/lib/indexnow";

function requestedKey(request: Request) {
  const url = new URL(request.url);
  const query = url.searchParams.get("key");
  if (query) return query;
  const match = url.pathname.match(/^\/([^/]+)\.txt$/);
  return match?.[1] ?? "";
}

export function GET(request: Request) {
  const requested = requestedKey(request);
  const body = indexNowKeyBody(requested);
  if (!body) return new Response("Not found", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
}
