import { xCatalogFeedResponse } from "@/lib/x-catalog-feed";

export const dynamic = "force-dynamic";

export function GET() {
  return xCatalogFeedResponse();
}
