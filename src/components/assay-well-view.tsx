import type { ReactNode } from "react";
import type { AssayCardView } from "@/lib/assay-card";

function AssayOverlay({ view }: { view: AssayCardView }) {
  const panelId = `assay-panel-${view.sku}`;
  const review = view.pillClosed === "Needs review";
  return (
    <>
      <button
        type="button"
        className={`assay-btn${review ? " assay-btn-review" : ""}`}
        aria-pressed="false"
        aria-controls={panelId}
        data-off={view.pillClosed}
        data-on={view.pillOpen}
      >
        <span className="assay-btn-label">{view.pillClosed}</span>
      </button>
      <div id={panelId} className="assay-overlay" role="region" aria-label={`Assay facts for ${view.sku}`}>
        <div className="assay-block">
          <p className="assay-kicker">Maker & Origin</p>
          <p className="assay-copy">{view.overlay.makerOrigin}</p>
        </div>
        <div className="assay-block">
          <p className="assay-kicker">{view.overlay.materialsLabel}</p>
          <p className="assay-copy">{view.overlay.materialsTiming}</p>
        </div>
        <div className="assay-block">
          <p className="assay-kicker">Skip it if...</p>
          <p className="assay-copy">{view.overlay.skipIf}</p>
        </div>
        <div className={`assay-stamp${review || view.paused ? " assay-stamp-review" : ""}`}>
          <span className="assay-stamp-line">{view.stamp}</span>
          <span className="assay-stamp-path">{view.assayPath}</span>
        </div>
      </div>
    </>
  );
}

export function AssayWellView({ view, children }: { view: AssayCardView; children: ReactNode }) {
  return (
    <div className={`assay-well${view.paused ? " is-paused" : ""}`} data-assay-sku={view.sku}>
      {children}
      <AssayOverlay view={view} />
    </div>
  );
}
