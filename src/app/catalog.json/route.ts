import { agentCatalogDocument } from "@/lib/agent-catalog";

export function GET() {
  return new Response(JSON.stringify(agentCatalogDocument()), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
    },
  });
}
