/* Local cutout webp. next/image would rewrite sizes we already set. */
/* eslint-disable @next/next/no-img-element */
import { FlagshipAssayCard } from "@/components/flagship-assay-card";
import { andersonCutoutSrc } from "@/lib/anderson-cutout";
import { andersonProductPath, formatMapPrice, visibleAndersonSkus } from "@/lib/anderson-teak";
import { PRICE_NOT_AVAILABLE } from "@/lib/anderson-copy";
import { shopperMaySeePrice } from "@/lib/server/price-visibility";
import { showShopPrices } from "@/lib/shop-prices";

export function FlagshipShelf() {
  const skus = visibleAndersonSkus();
  const pricesFlag = showShopPrices();
  return (
    <section className="flagship-shelf" aria-labelledby="flagship-heading">
      <p className="flagship-eyebrow">
        <span className="flagship-dot" aria-hidden="true" />
        SOLD BY XV-AISLE
      </p>
      <h2 id="flagship-heading">Direct US Furniture Collection</h2>
      <p className="flagship-sub">Shipping included in every price. Direct from a verified US warehouse.</p>
      <ul className="flagship-grid">
        {skus.map((sku, index) => {
          const pricesOn = shopperMaySeePrice(sku.sku, pricesFlag);
          const locked = pricesFlag && !pricesOn;
          return (
            <li key={sku.sku}>
              <FlagshipAssayCard
                sku={sku.sku}
                href={andersonProductPath(sku.sku)}
                cta="View piece"
                well={
                  <span
                    className="dark-well flagship-well"
                    style={{ viewTransitionName: `sku-stage-${sku.sku}` }}
                  >
                    <img
                      src={andersonCutoutSrc(sku.sku, 600)}
                      alt={sku.image.alt}
                      width={600}
                      height={600}
                      loading={index < 4 ? undefined : "lazy"}
                      decoding="async"
                    />
                  </span>
                }
              >
                <span className="flagship-pill">Shipping included</span>
                <span className="flagship-title">{sku.name}</span>
                {pricesOn ? (
                  <span className="flagship-price">{formatMapPrice(sku.mapCents)}</span>
                ) : locked ? (
                  <span className="shop-card-price" aria-hidden="true">
                    {PRICE_NOT_AVAILABLE}
                  </span>
                ) : null}
              </FlagshipAssayCard>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
