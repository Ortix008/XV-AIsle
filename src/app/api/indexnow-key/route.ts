import { indexNowKeyBody } from "@/lib/indexnow";

export function GET(request: Request) {
  const requested = new URL(request.url).searchParams.get("key");
  const body = indexNowKeyBody(requested);
  if (!body) return new Response("Not found", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
}
