import { publishedLlmsTxt } from "@/lib/llms-public";

export function GET() {
  return new Response(publishedLlmsTxt(), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
    },
  });
}
