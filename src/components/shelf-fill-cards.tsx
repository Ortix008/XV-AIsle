import { Button } from "@/components/ui/button";
import {
  AMAZON_PAID_LINK_LABEL,
  AMAZON_PICK_BUTTON_LABEL,
  amazonPickUrl,
  pickLinkLabel,
} from "@/lib/amazon-aisles";
import { PRICE_COMING_SOON, shopperShelfNonAmazon, shopperShelfRows, type ShelfFillRow } from "@/lib/shelf-fill";

function ShelfCard({ row }: { row: ShelfFillRow }) {
  if (row.type === "amazon" && row.asin) {
    return (
      <article className="affiliate-card">
        <h2 className="affiliate-card-name">{row.title}</h2>
        <div className="affiliate-buy-row">
          <Button asChild className="affiliate-buy">
            <a
              href={amazonPickUrl(row.asin)}
              target="_blank"
              rel="sponsored noopener noreferrer"
              aria-label={pickLinkLabel(row.title)}
            >
              {AMAZON_PICK_BUTTON_LABEL}
            </a>
          </Button>
          <span className="affiliate-paid">{AMAZON_PAID_LINK_LABEL}</span>
        </div>
      </article>
    );
  }
  return (
    <article className="affiliate-card">
      <h2 className="affiliate-card-name">
        <a href={row.url} target="_blank" rel="noopener noreferrer">
          {row.title}
        </a>
      </h2>
      <p className="affiliate-fine">{PRICE_COMING_SOON}</p>
    </article>
  );
}

function ShelfList({ rows }: { rows: readonly ShelfFillRow[] }) {
  if (rows.length === 0) return null;
  return (
    <ul className="shelf-buy-grid">
      {rows.map((row) => (
        <li key={`${row.type}:${row.asin ?? row.url}`}>
          <ShelfCard row={row} />
        </li>
      ))}
    </ul>
  );
}

/** Non-Amazon shelf rows. Amazon rows stay in the aisle's paid-link grid. */
export function ShelfNonAmazon({ slug }: { slug: string }) {
  return <ShelfList rows={shopperShelfNonAmazon(slug)} />;
}

/** Dan's rows for a guide page: own, dropship, and POD first, then Amazon. */
export function ShelfGuideRows({ slug }: { slug: string }) {
  return <ShelfList rows={shopperShelfRows(slug)} />;
}
