/* Local staged webp. next/image would rewrite sizes we already set. */
/* eslint-disable @next/next/no-img-element */

export function AmericanDogStage({ sku, src, alt }: { sku: string; src: string; alt: string }) {
  return (
    <div className="sku-stage">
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
      <dialog className="sku-zoom" aria-label={alt}>
        <button type="button" className="sku-zoom-close" data-zoom-close="" aria-label="Close photo">
          Close
        </button>
        <img src={src} alt={alt} width={1000} height={1000} decoding="async" />
      </dialog>
    </div>
  );
}
