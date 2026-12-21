/* Local product photos. next/image would rewrite sizes we already set. */
/* eslint-disable @next/next/no-img-element */
import { TeakCheckout } from "@/components/teak-checkout";
import {
  directBrandCheckoutEligible,
  directBrandProductJsonLd,
  type DirectBrandConfig,
  type DirectBrandSku,
} from "@/lib/direct-brands";
import { shopperSkuCheckoutRefused } from "@/lib/teak-buy";
import { shopperMaySeePrice } from "@/lib/server/price-visibility";
import { shopperCardCharge } from "@/lib/server/stripe";
import { TEAK_PAYMENT_UNAVAILABLE_LINE, teakPaymentNote } from "@/lib/teak-shopper-lines";
import { supportAddress } from "@/lib/signup-copy";
import { formatMapPrice } from "@/lib/anderson-teak";

const CLOSED_LINE = "We're not taking orders yet, but we're happy to help in the meantime. Email us at {SUPPORT_EMAIL}.";

export function DirectBrandShelf({ brand }: { brand: DirectBrandConfig }) {
  const visible = brand.skus.filter((sku) => sku.visible);
  return (
    <section className="ap-band">
      <h1>{brand.displayName}</h1>
      <p className="ap-band-intro">{brand.sellerLine}</p>
      <p className="ap-facts">{brand.shipsFrom}</p>
      <ul className="ap-grid">
        {visible.map((sku) => (
          <li key={sku.sku}>
            <article className="ap-teak">
              <h2 className="ap-name">
                <a href={`/aisles/${brand.slug}/${sku.sku}`}>{sku.name}</a>
              </h2>
              <p className="ap-facts">{sku.hook}</p>
            </article>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function DirectBrandProduct({
  brand,
  sku,
  origin,
}: {
  brand: DirectBrandConfig;
  sku: DirectBrandSku;
  origin: string;
}) {
  const pricesOn = shopperMaySeePrice(sku.sku);
  const checkoutClosed = shopperSkuCheckoutRefused({ productId: sku.sku });
  const eligible = directBrandCheckoutEligible(sku.sku);
  const paymentNote = teakPaymentNote(checkoutClosed ? null : shopperCardCharge(), !checkoutClosed);
  const jsonLd = JSON.stringify(
    directBrandProductJsonLd(brand, sku, origin, pricesOn, Boolean(pricesOn && !checkoutClosed && eligible)),
  ).replace(/</g, "\\u003c");
  return (
    <article className="ap-product-page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <div className="ap-product-plate">
        <div className="ap-plate">
          <div className="product-plate">
            <img src={sku.image.src} alt={sku.image.alt} width={800} height={800} decoding="async" />
          </div>
        </div>
      </div>
      <div className="ap-product-details">
        <div className="ap-chip-row">
          <p className="ap-sold-chip">{brand.sellerLine}</p>
          <p className="ap-sku">{sku.sku}</p>
        </div>
        <h1>{sku.name}</h1>
        {pricesOn ? <p className="ap-price">{formatMapPrice(sku.priceCents)}</p> : null}
        {sku.shippingCents > 0 && pricesOn ? <p className="ap-facts">Shipping {formatMapPrice(sku.shippingCents)}</p> : null}
        <p className="ap-facts">{sku.hook}</p>
        <p className="ap-facts">{brand.shipsFrom}</p>
        <p className="ap-facts">{brand.leadTime}</p>
        <p className="ap-facts">{brand.returnPolicySummary}</p>
        {sku.prop65Note || brand.prop65Note ? <p className="ap-safety-line">{sku.prop65Note || brand.prop65Note}</p> : null}
        <TeakCheckout
          productId={sku.sku}
          closed={checkoutClosed || !eligible}
          closedLine={CLOSED_LINE}
          supportEmail={supportAddress()}
          canOrder={eligible}
          paymentNote={paymentNote}
          payDisabled={paymentNote === TEAK_PAYMENT_UNAVAILABLE_LINE}
        />
      </div>
    </article>
  );
}
