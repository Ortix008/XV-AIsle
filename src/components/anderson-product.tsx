import { MakersLedger } from "@/components/assay-well";
import { TeakHolidayBanner } from "@/components/teak-holiday-banner";
import { VerifiedFacts } from "@/components/verified-facts";
import { Prop65Warning } from "@/components/prop65-warning";
import { TeakCheckout } from "@/components/teak-checkout";
import { SkuStage } from "@/components/sku-stage";
import { shopperSkuCheckoutRefused } from "@/lib/teak-buy";
import { isPricedTeakSku } from "@/lib/sku-price";
import { holidayShipNote, TEAK_DELIVERY_LINE } from "@/lib/teak-copy";
import { PRICE_NOT_AVAILABLE } from "@/lib/anderson-copy";
import { shopperMaySeePrice } from "@/lib/server/price-visibility";
import { shopperCardCharge, storeCheckoutAddsShippingCharge } from "@/lib/server/stripe";
import { showShopPrices } from "@/lib/shop-prices";
import { TEAK_CARD_CHARGE_LINE, TEAK_PAYMENT_UNAVAILABLE_LINE, teakPaymentNote, teakShippingIncludedLine } from "@/lib/teak-shopper-lines";
import { supportAddress } from "@/lib/signup-copy";
import {
  ANDERSON_CHECKOUT_CLOSED_LINE,
  ANDERSON_DAMAGE_LINE,
  ANDERSON_TAX_REFUND,
  ANDERSON_RECALL_HREF,
  ANDERSON_RECALL_LINE,
  ANDERSON_RETURN_BOX,
  andersonReturnsFee,
  ANDERSON_RETURN_WINDOW,
  ANDERSON_RETURNS_HEADING,
  ANDERSON_RETURNS_NOTE,
  ANDERSON_SELLER_LINE,
  DELIVERY_ESTIMATE_NOTE,
  DELIVERY_HEADING,
  DELIVERY_HOLIDAY,
  DELIVERY_SHIPS_FROM,
  DELIVERY_TRACKING,
  deliveryLeadLine,
  formatMapPrice,
  type AndersonSku,
} from "@/lib/anderson-teak";
import { catalogItemBySku, catalogProductGraph } from "@/lib/agent-catalog";
import { assayCheckoutPaused } from "@/lib/assay-live";
import { ASSAY_PAUSED_CHECKOUT } from "@/lib/assay-records";

function AndersonReturnsList({ shippingCents = null }: { shippingCents?: number | null }) {
  return (
    <ul>
      <li>{andersonReturnsFee(shippingCents)}</li>
      <li>{ANDERSON_TAX_REFUND}</li>
      <li>{ANDERSON_DAMAGE_LINE}</li>
      <li>{ANDERSON_RETURN_BOX}</li>
      <li>{ANDERSON_RETURN_WINDOW}</li>
      <li>{ANDERSON_RETURNS_NOTE}</li>
    </ul>
  );
}

export function AndersonReturns() {
  return (
    <section className="ap-returns" id="anderson-returns">
      <h1>{ANDERSON_RETURNS_HEADING}</h1>
      <AndersonReturnsList shippingCents={0} />
    </section>
  );
}

/** Delivery block from the aisle product page. Hidden when that SKU has no lead time. */
export function AndersonDelivery({
  leadBusinessDays,
  deliveryLine = null,
  holidayNote = null,
}: {
  leadBusinessDays: number;
  deliveryLine?: string | null;
  holidayNote?: string | null;
}) {
  return (
    <section className="ap-terms">
      <h2>{DELIVERY_HEADING}</h2>
      <ul>
        <li>{DELIVERY_SHIPS_FROM}</li>
        <li>{deliveryLeadLine(leadBusinessDays)}</li>
        {deliveryLine ? <li>{deliveryLine}</li> : null}
        <li>{DELIVERY_ESTIMATE_NOTE}</li>
        <li>{DELIVERY_TRACKING}</li>
        <li>{DELIVERY_HOLIDAY}</li>
        {holidayNote ? <li>{holidayNote}</li> : null}
      </ul>
    </section>
  );
}

/** Returns and delivery the aisle product page shows for a teak SKU. */
export function AndersonProductTerms({
  leadBusinessDays,
  shippingCents = null,
  sku = null,
}: {
  leadBusinessDays: number | null;
  shippingCents?: number | null;
  sku?: string | null;
}) {
  const deliveryLine = sku && isPricedTeakSku(sku) && sku !== "CT-4320" ? TEAK_DELIVERY_LINE : null;
  const note = holidayShipNote();
  return (
    <>
      <section className="ap-terms">
        <h2>{ANDERSON_RETURNS_HEADING}</h2>
        <AndersonReturnsList shippingCents={shippingCents} />
      </section>
      {typeof leadBusinessDays === "number" ? (
        <AndersonDelivery leadBusinessDays={leadBusinessDays} deliveryLine={deliveryLine} holidayNote={note} />
      ) : null}
    </>
  );
}

export function AndersonProduct({
  sku,
  origin: _origin,
  showPrices = showShopPrices(),
}: {
  sku: AndersonSku;
  origin: string;
  showPrices?: boolean;
}) {
  void _origin;
  const orderable = sku.shippingCents != null;
  const pricesOn = shopperMaySeePrice(sku.sku, showPrices);
  const locked = showPrices && !orderable;
  const checkoutClosed = shopperSkuCheckoutRefused({ productId: sku.sku });
  const paymentNote = teakPaymentNote(checkoutClosed ? null : shopperCardCharge(), !checkoutClosed);
  const shippingLine = teakShippingIncludedLine({
    checkoutOpen: !checkoutClosed,
    shippingCents: sku.shippingCents,
    addsShippingCharge: storeCheckoutAddsShippingCharge(),
  });
  const item = catalogItemBySku(sku.sku);
  const jsonLd = JSON.stringify(item ? catalogProductGraph(item, pricesOn) : {}).replace(/</g, "\\u003c");
  const deliveryLine = typeof sku.leadBusinessDays === "number" ? deliveryLeadLine(sku.leadBusinessDays) : null;
  return (
    <div className="teak-aisle-product">
      <TeakHolidayBanner />
      <article className="ap-product-page sku-buy-block">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
        <SkuStage sku={sku.sku} alt={sku.image.alt} />
        <div className="sku-buy-col">
          <h1>{sku.name}</h1>
          <div className="ap-chip-row">
            <p className="ap-sold-chip">{ANDERSON_SELLER_LINE}</p>
            <p className="ap-sku">{sku.sku}</p>
          </div>
          <div className="ap-offer">
            {pricesOn ? <p className="ap-price sku-price">{formatMapPrice(sku.mapCents)}</p> : locked ? <p className="shop-card-price" aria-hidden="true">{PRICE_NOT_AVAILABLE}</p> : null}
            {shippingLine ? <p className="sku-ship-badge">{shippingLine}</p> : null}
          </div>
          {pricesOn && sku.shippingCents != null && sku.shippingCents > 0 ? (
            <p className="ap-facts">Shipping {formatMapPrice(sku.shippingCents)}</p>
          ) : null}
          <TeakCheckout
            productId={sku.sku}
            closed={checkoutClosed}
            closedLine={assayCheckoutPaused(sku.sku) ? ASSAY_PAUSED_CHECKOUT : ANDERSON_CHECKOUT_CLOSED_LINE}
            supportEmail={supportAddress()}
            canOrder={orderable}
            paymentNote={paymentNote === TEAK_CARD_CHARGE_LINE ? null : paymentNote}
            shippingLine={null}
            holidayNote={holidayShipNote()}
            deliveryLine={deliveryLine}
            payDisabled={paymentNote === TEAK_PAYMENT_UNAVAILABLE_LINE}
            priceLabel={pricesOn ? formatMapPrice(sku.mapCents) : null}
          />
          <Prop65Warning />
          {pricesOn && orderable && typeof sku.leadBusinessDays === "number" ? <VerifiedFacts sku={sku.sku} /> : null}
          <MakersLedger sku={sku.sku} />
          <p className="ap-facts">
            {sku.dimensions} · {sku.weightLb} lb
          </p>
          <ul className="ap-benefit-rows">
            {sku.benefits.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          {sku.safety ? <p className="ap-safety-line">{sku.safety}</p> : null}
          <AndersonProductTerms leadBusinessDays={sku.leadBusinessDays} shippingCents={sku.shippingCents} sku={sku.sku} />
          <dl className="ap-receipt">
            <div>
              <dt>Recall check</dt>
              <dd>
                {ANDERSON_RECALL_LINE}{" "}
                <a className="ap-cpsc" href={ANDERSON_RECALL_HREF}>
                  View CPSC search
                </a>
              </dd>
            </div>
          </dl>
        </div>
      </article>
    </div>
  );
}
