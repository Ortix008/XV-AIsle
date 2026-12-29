import type { ReactNode } from "react";
import type { AssayCardView } from "@/lib/assay-card";

function AssayButton({ view }: { view: AssayCardView }) {
  const panelId = `assay-panel-${view.sku}`;
  const review = view.pillClosed === "Needs review";
  return (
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
  );
}

function AssayOverlay({ view, includeButton = true }: { view: AssayCardView; includeButton?: boolean }) {
  const panelId = `assay-panel-${view.sku}`;
  const review = view.pillClosed === "Needs review";
  return (
    <>
      {includeButton ? <AssayButton view={view} /> : null}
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

export function AssayWellView({
  view,
  children,
  shopCard = false,
}: {
  view: AssayCardView;
  children: ReactNode;
  /** ShopGrid cards can move the pill below the photo on narrow screens. */
  shopCard?: boolean;
}) {
  return (
    <div
      className={`assay-well${shopCard ? " assay-well-shop" : ""}${view.paused ? " is-paused" : ""}`}
      data-assay-sku={view.sku}
    >
      {shopCard ? (
        <div className="assay-stage">
          {children}
          <AssayOverlay view={view} includeButton={false} />
        </div>
      ) : (
        <>
          {children}
          <AssayOverlay view={view} />
        </>
      )}
      {shopCard ? <AssayButton view={view} /> : null}
    </div>
  );
}
