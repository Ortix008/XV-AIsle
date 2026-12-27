/* Local cutout webp. next/image would rewrite sizes we already set. */
/* eslint-disable @next/next/no-img-element */
import { AssayWell } from "@/components/assay-well";
import { andersonCutoutSrc } from "@/lib/anderson-cutout";

export function SkuStage({ sku, alt }: { sku: string; alt: string }) {
  const src = andersonCutoutSrc(sku, 1000);
  return (
    <div className="sku-stage">
      <AssayWell sku={sku}>
        <div className="sku-snap" aria-label={alt}>
          <button
            type="button"
            className="dark-well sku-hero-well"
            data-zoom-open=""
            style={{ viewTransitionName: `sku-stage-${sku}` }}
          >
            <img src={src} alt={alt} width={1000} height={1000} fetchPriority="high" decoding="async" />
          </button>
        </div>
      </AssayWell>
      <dialog className="sku-zoom" aria-label={alt}>
        <button type="button" className="sku-zoom-close" data-zoom-close="" aria-label="Close photo">
          Close
        </button>
        <img src={src} alt={alt} width={1000} height={1000} decoding="async" />
      </dialog>
    </div>
  );
}
