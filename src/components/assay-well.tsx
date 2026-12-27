import { assayCardView } from "@/lib/assay-live";
import { ASSAY_LEDGER_FOOTER, assayRecordBySku } from "@/lib/assay-records";
import { AssayWellView } from "@/components/assay-well-view";
import type { ReactNode } from "react";

export function AssayWell({ sku, children }: { sku: string; children: ReactNode }) {
  const view = assayCardView(sku);
  if (!view) return <>{children}</>;
  return <AssayWellView view={view}>{children}</AssayWellView>;
}

export function MakersLedger({ sku }: { sku: string }) {
  const record = assayRecordBySku(sku);
  if (!record) return null;
  const rows = [
    ["Maker", record.ledger.maker],
    ["Built from", record.ledger.builtFrom],
    ["Ships from", record.ledger.shipsFrom],
    ["Timing and shipping", record.ledger.timing],
    ["Returns", record.ledger.returns],
    ["Last verified", record.ledger.lastVerified],
    ["Skip it if...", record.ledger.skipIf],
  ] as const;
  return (
    <section className="makers-ledger" aria-labelledby={`makers-ledger-${sku}`}>
      <h2 id={`makers-ledger-${sku}`}>Maker&apos;s Ledger</h2>
      <dl>
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <p className="makers-ledger-footer">{ASSAY_LEDGER_FOOTER}</p>
    </section>
  );
}
