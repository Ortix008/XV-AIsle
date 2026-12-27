import { assayKeyDocument } from "@/lib/assay-live";

export const dynamic = "force-dynamic";

export function GET() {
  return Response.json(assayKeyDocument(), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
