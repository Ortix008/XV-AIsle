/* eslint-disable @next/next/no-img-element */
import { TeakCheckout } from "@/components/teak-checkout";
import {
  ANDERSON_DAMAGE_LINE,
  ANDERSON_FEE_REFUND,
  ANDERSON_HOLIDAY_NOTE,
  ANDERSON_RECALL_HREF,
  ANDERSON_RECALL_LINE,
  ANDERSON_RETURN_BOX,
  ANDERSON_RETURN_SHIPPING,
  ANDERSON_RETURN_WINDOW,
  ANDERSON_RETURNS_HEADING,
  ANDERSON_RETURNS_NOTE,
  ANDERSON_SELLER_LINE,
  ANDERSON_SHIPS_FROM,
  andersonOfferJsonLd,
  deliveryEstimate,
  formatMapPrice,
  type AndersonSku,
} from "@/lib/anderson-teak";

export function AndersonReturns() {
  return (
    <section className="ap-returns" id="anderson-returns">
      <h2>{ANDERSON_RETURNS_HEADING}</h2>
      <ul>
        <li>{ANDERSON_RETURN_WINDOW}</li>
        <li>{ANDERSON_RETURN_SHIPPING}</li>
        <li>{ANDERSON_FEE_REFUND}</li>
        <li>{ANDERSON_RETURN_BOX}</li>
        <li>{ANDERSON_RETURNS_NOTE}</li>
        <li>{ANDERSON_DAMAGE_LINE}</li>
      </ul>
    </section>
  );
}

export function AndersonProduct({ sku, origin }: { sku: AndersonSku; origin: string }) {
  const jsonLd = JSON.stringify(andersonOfferJsonLd(sku, origin)).replace(/</g, "\\u003c");
  return (
    <article className="ap-product-page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <div className="ap-plate">
        <img
          src={sku.image.src}
          srcSet={sku.image.srcSet}
          sizes="(min-width: 1280px) 1072px, 100vw"
          alt={sku.image.alt}
          width={sku.image.width}
          height={sku.image.height}
          decoding="async"
        />
      </div>
      <div className="ap-chip-row">
        <p className="ap-sold-chip">{ANDERSON_SELLER_LINE}</p>
        <p className="ap-sku">{sku.sku}</p>
      </div>
      <h1>{sku.name}</h1>
      <p className="ap-price">{formatMapPrice(sku.mapCents)}</p>
      <p className="ap-facts">
        {sku.dimensions} · {sku.weightLb} lb
      </p>
      <ul className="ap-benefit-rows">
        {sku.benefits.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <section className="ap-terms">
        <h2>{ANDERSON_RETURNS_HEADING}</h2>
        <ul>
          <li>{ANDERSON_FEE_REFUND}</li>
          <li>{ANDERSON_RETURN_BOX}</li>
          <li>{sku.specs}</li>
          {sku.safety ? <li className="ap-safety-line">{sku.safety}</li> : null}
          <li>{deliveryEstimate(sku.leadBusinessDays)}</li>
          <li>{ANDERSON_HOLIDAY_NOTE}</li>
          <li>{ANDERSON_RETURNS_NOTE}</li>
        </ul>
      </section>
      <dl className="ap-receipt">
        <div>
          <dt>Ships from</dt>
          <dd>{ANDERSON_SHIPS_FROM}</dd>
        </div>
        <div>
          <dt>Recall check</dt>
          <dd>
            {ANDERSON_RECALL_LINE}{" "}
            <a href={ANDERSON_RECALL_HREF}>{ANDERSON_RECALL_HREF}</a>
          </dd>
        </div>
      </dl>
      <TeakCheckout productId={sku.sku} />
    </article>
  );
}
