import Link from "next/link";
import {
  catalogDisplayDate,
  catalogItemBySku,
  verifiedFactsRows,
  type AgentCatalogItem,
} from "@/lib/agent-catalog";

export function VerifiedFacts({
  sku,
  item = sku ? catalogItemBySku(sku) : undefined,
}: {
  sku?: string;
  item?: AgentCatalogItem;
}) {
  if (!item) return null;
  const rows = verifiedFactsRows(item);
  return (
    <section className="vf-block" aria-labelledby="vf-heading">
      <header className="vf-head">
        <h2 id="vf-heading">Verified Facts</h2>
        <p className="vf-checked">
          Checked on <time dateTime={item.price_checked_on}>{catalogDisplayDate(item.price_checked_on)}</time>
        </p>
      </header>
      <dl className="vf-grid">
        {rows.map((row) => (
          <div key={row.label} className="vf-row">
            <dt>{row.label}</dt>
            <dd>
              {row.label === "Availability" ? (
                <span className={item.availability === "InStock" ? "vf-pill vf-pill-in" : "vf-pill vf-pill-out"}>
                  {row.value}
                </span>
              ) : row.href ? (
                <>
                  {row.value}{" "}
                  <Link href={row.href} className="vf-link">
                    Anderson Teak returns
                  </Link>
                </>
              ) : (
                row.value
              )}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
