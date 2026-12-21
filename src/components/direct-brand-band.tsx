/* Local product photos. next/image would rewrite sizes we already set. */
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import {
  directBrandProductPath,
  visibleDirectBrandSkusByAisle,
  type DirectBrandConfig,
} from "@/lib/direct-brands";

/** Renders nothing while the live registry has no visible SKUs for this aisle. */
export function DirectBrandBand({
  aisle,
  brands,
}: {
  aisle: string;
  brands?: readonly DirectBrandConfig[];
}) {
  const rows = visibleDirectBrandSkusByAisle(aisle, brands);
  if (rows.length === 0) return null;
  return (
    <section className="ap-band" aria-labelledby={`direct-brand-${aisle}`}>
      <h2 id={`direct-brand-${aisle}`}>Sold by XV-AIsle</h2>
      <ul className="ap-grid">
        {rows.map(({ brand, sku }) => (
          <li key={`${brand.slug}-${sku.sku}`}>
            <article className="ap-teak">
              <div className="ap-plate">
                <div className="product-plate">
                  <img src={sku.image.src} alt={sku.image.alt} width={800} height={800} loading="lazy" decoding="async" />
                </div>
              </div>
              <p className="ap-sold-chip">{brand.sellerLine}</p>
              <h3 className="ap-name">
                <Link href={directBrandProductPath(brand.slug, sku.sku)}>{sku.name}</Link>
              </h3>
              <p className="ap-facts">{sku.hook}</p>
            </article>
          </li>
        ))}
      </ul>
    </section>
  );
}
