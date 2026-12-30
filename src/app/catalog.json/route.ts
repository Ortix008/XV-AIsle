import { agentCatalogDocument } from "@/lib/agent-catalog";

export const dynamic = "force-dynamic";

export function GET() {
  return new Response(JSON.stringify(agentCatalogDocument()), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
    },
  });
}
