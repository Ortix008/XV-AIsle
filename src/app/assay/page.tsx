import type { Metadata } from "next";
import Link from "next/link";
import { ShopFrame } from "@/components/shop-frame";
import { HOW_WE_JUDGE_PATH } from "@/lib/aisle-pages";
import { assayIndexRows } from "@/lib/assay-live";
import { ASSAY_INDEX_LEAD, ASSAY_INDEX_PATH, ASSAY_KEY_PATH } from "@/lib/assay-records";
import { canonicalUrl, describedMetadata } from "@/lib/page-seo";

export const dynamic = "force-dynamic";

export const metadata: Metadata = describedMetadata(
  ASSAY_INDEX_LEAD,
  "Assay Mode · XV-AIsle",
  canonicalUrl(ASSAY_INDEX_PATH),
);

export default function AssayIndexPage() {
  const rows = assayIndexRows();
  return (
    <ShopFrame showStorePayLine={false} showBrandBlock={false}>
      <article className="assay-index">
        <p className="ap-eyebrow">
          <span className="ap-dot" aria-hidden="true" />
          ASSAY MODE
        </p>
        <h1>Assay Mode</h1>
        <p className="assay-index-lead">{ASSAY_INDEX_LEAD}</p>
        <p className="assay-index-links">
          <a href="/catalog.json">Public catalog</a>
          <a href={ASSAY_KEY_PATH}>Assay public key</a>
          <Link href={HOW_WE_JUDGE_PATH}>How we judge products</Link>
        </p>
        <div className="assay-index-table-wrap">
          <table className="assay-index-table">
            <caption>Live products and the signed assay record for each one</caption>
            <thead>
              <tr>
                <th scope="col">Product</th>
                <th scope="col">SKU</th>
                <th scope="col">Status</th>
                <th scope="col">Links</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.sku}>
                  <th scope="row">{row.title}</th>
                  <td className="assay-index-sku-cell">
                    <span className="assay-index-sku">{row.sku}</span>
                  </td>
                  <td>
                    <span className="assay-index-status" data-status={row.status}>
                      {row.statusLabel}
                    </span>
                  </td>
                  <td className="assay-index-links-cell">
                    <span className="assay-index-row-links">
                      <Link href={row.shopPath}>Shop {row.sku}</Link>
                      <a href={row.assayHref}>Assay JSON</a>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>
    </ShopFrame>
  );
}
