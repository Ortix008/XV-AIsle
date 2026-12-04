/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { TeakCheckout } from "@/components/teak-checkout";
import {
  ANDERSON_DAMAGE_LINE,
  ANDERSON_FEE_GLANCE,
  ANDERSON_FEE_REFUND,
  ANDERSON_HOLIDAY_NOTE,
  ANDERSON_RETURN_ADDRESS_LINE,
  ANDERSON_RETURN_BOX,
  ANDERSON_RETURN_SHIPPING,
  ANDERSON_RETURN_WINDOW,
  ANDERSON_RETURNS_HEADING,
  ANDERSON_SELLER_LINE,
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
        <li>{ANDERSON_RETURN_ADDRESS_LINE}</li>
        <li>{ANDERSON_DAMAGE_LINE}</li>
      </ul>
    </section>
  );
}

export function AndersonProduct({ sku, origin }: { sku: AndersonSku; origin: string }) {
  const jsonLd = JSON.stringify(andersonOfferJsonLd(sku, origin)).replace(/</g, "\\u003c");
  return (
    <article className={sku.manufacturedWood ? "ap-product ap-wood" : "ap-product"}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <div className="ap-plate">
        <img
          src={sku.image.src}
          srcSet={sku.image.srcSet}
          sizes="(min-width: 1280px) 560px, 100vw"
          alt={sku.image.alt}
          width={sku.image.width}
          height={sku.image.height}
          decoding="async"
        />
      </div>
      <div>
        <p className="ap-sold-chip">{ANDERSON_SELLER_LINE}</p>
        <p className="ap-sku">{sku.sku}</p>
        <h1>{sku.name}</h1>
        <p className="ap-price">{formatMapPrice(sku.mapCents)}</p>
        <p className="ap-why">{sku.hook}</p>
        <ul className="ap-benefits">
          {sku.benefits.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        <p className="ap-facts">{sku.specs}</p>
        {sku.safety ? <p className="ap-safety">{sku.safety}</p> : null}
        <p className="ap-facts">{deliveryEstimate(sku.leadBusinessDays)}</p>
        <p className="ap-facts">{ANDERSON_HOLIDAY_NOTE}</p>
        <p className="ap-facts">{ANDERSON_FEE_GLANCE}</p>
        <TeakCheckout productId={sku.sku} />
        <AndersonReturns />
        <p>
          <Link href="/aisles/anderson-teak">Back to the shelf</Link>
        </p>
      </div>
    </article>
  );
}
