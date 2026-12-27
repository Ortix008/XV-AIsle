import Link from "next/link";
import type { ReactNode } from "react";
import { AssayWell } from "@/components/assay-well";
import { assayCardView } from "@/lib/assay-live";

export function FlagshipAssayCard({
  sku,
  href,
  titleId,
  well,
  children,
  cta,
}: {
  sku: string;
  href: string;
  titleId?: string;
  well: ReactNode;
  children: ReactNode;
  cta: string;
}) {
  const view = assayCardView(sku);
  return (
    <article className="sku-card flagship-card">
      <AssayWell sku={sku}>
        <Link href={href} className="flagship-well-link" aria-labelledby={titleId}>
          {well}
        </Link>
      </AssayWell>
      <Link href={href} className="flagship-copy-link">
        {children}
      </Link>
      {view?.paused ? (
        <span className="flagship-cta flagship-cta-paused">{view.ctaPaused}</span>
      ) : (
        <Link href={href} className="flagship-cta">
          {cta}
        </Link>
      )}
    </article>
  );
}
