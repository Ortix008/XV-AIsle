import { signedAssayDocument } from "@/lib/assay-live";

export const dynamic = "force-dynamic";

function skuFromParam(raw: string) {
  return raw.endsWith(".json") ? raw.slice(0, -5) : raw;
}

export async function GET(_request: Request, context: { params: Promise<{ sku: string }> }) {
  const { sku: raw } = await context.params;
  const sku = skuFromParam(raw);
  const document = signedAssayDocument(sku);
  if (!document) {
    return Response.json({ error: "Unknown assay SKU." }, { status: 404 });
  }
  return Response.json(document, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
