/* Local staged webp. next/image would rewrite sizes we already set. */
/* eslint-disable @next/next/no-img-element */
import { FlagshipAssayCard } from "@/components/flagship-assay-card";
import {
  ALPCOUR_BRAND,
  alpcourProductPath,
  formatAlpcourPrice,
  visibleAlpcourSkus,
} from "@/lib/alpcour";
import { shopperMaySeePrice } from "@/lib/server/price-visibility";
import { showShopPrices } from "@/lib/shop-prices";

export function AlpcourShelf() {
  const skus = visibleAlpcourSkus();
  const pricesFlag = showShopPrices();
  return (
    <section className="flagship-shelf" aria-labelledby="alpcour-heading">
      <p className="flagship-eyebrow">
        <span className="flagship-dot" aria-hidden="true" />
        SOLD BY XV-AISLE
      </p>
      <h2 id="alpcour-heading">{ALPCOUR_BRAND}</h2>
      <p className="flagship-sub">Shipping is included in the price.</p>
      <ul className="flagship-grid">
        {skus.map((sku, index) => {
          const pricesOn = shopperMaySeePrice(sku.sku, pricesFlag);
          return (
            <li key={sku.sku}>
              <FlagshipAssayCard
                sku={sku.sku}
                href={alpcourProductPath(sku.sku)}
                cta="Add to bag"
                well={
                  <span className="dark-well flagship-well" style={{ viewTransitionName: `sku-stage-${sku.sku}` }}>
                    <img
                      src={sku.image.src}
                      alt={sku.image.alt}
                      width={1000}
                      height={1000}
                      loading={index < 4 ? undefined : "lazy"}
                      decoding="async"
                    />
                  </span>
                }
              >
                <span className="flagship-pill">Shipping included</span>
                <span className="flagship-title">{sku.shortTitle}</span>
                <span className="flagship-sub">{sku.blurb}</span>
                {pricesOn ? <span className="flagship-price">{formatAlpcourPrice(sku.priceCents)}</span> : null}
              </FlagshipAssayCard>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
