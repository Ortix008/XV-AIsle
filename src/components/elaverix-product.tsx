import { MakersLedger } from "@/components/assay-well";
import { VerifiedFacts } from "@/components/verified-facts";
import { TeakCheckout } from "@/components/teak-checkout";
import { ElaverixStage } from "@/components/elaverix-stage";
import { shopperSkuCheckoutRefused } from "@/lib/teak-buy";
import { shopperMaySeePrice } from "@/lib/server/price-visibility";
import { shopperCardCharge, storeCheckoutAddsShippingCharge } from "@/lib/server/stripe";
import { showShopPrices } from "@/lib/shop-prices";
import { TEAK_CARD_CHARGE_LINE, TEAK_PAYMENT_UNAVAILABLE_LINE, teakPaymentNote, teakShippingIncludedLine } from "@/lib/teak-shopper-lines";
import { supportAddress } from "@/lib/signup-copy";
import { getDb } from "@/lib/server/db";
import { elaverixRushEnabled } from "@/lib/server/elaverix-shelf";
import {
  ELAVERIX_CHECKOUT_CLOSED_LINE,
  ELAVERIX_DELIVERY_ESTIMATE,
  ELAVERIX_MAKER_LINE,
  ELAVERIX_PERSONALIZATION_PLACEHOLDER,
  ELAVERIX_PERSONALIZATION_REMINDER,
  elaverixReturnsShopperLine,
  ELAVERIX_RUSH_LABEL,
  ELAVERIX_SELLER_LINE,
  elaverixLeadLine,
  elaverixSpecsForDisplay,
  formatElaverixPrice,
  type ElaverixSku,
} from "@/lib/elaverix";
import { catalogItemBySku, catalogProductGraph } from "@/lib/agent-catalog";
import { assayCheckoutPaused } from "@/lib/assay-live";
import { ASSAY_PAUSED_CHECKOUT } from "@/lib/assay-records";

export function ElaverixProduct({
  sku,
  origin: _origin,
  showPrices = showShopPrices(),
}: {
  sku: ElaverixSku;
  origin: string;
  showPrices?: boolean;
}) {
  void _origin;
  const pricesOn = shopperMaySeePrice(sku.sku, showPrices);
  const checkoutClosed = shopperSkuCheckoutRefused({ productId: sku.sku });
  const paymentNote = teakPaymentNote(checkoutClosed ? null : shopperCardCharge(), !checkoutClosed);
  const shippingLine = teakShippingIncludedLine({
    checkoutOpen: !checkoutClosed,
    shippingCents: sku.shippingCents,
    addsShippingCharge: storeCheckoutAddsShippingCharge(),
  });
  const item = catalogItemBySku(sku.sku);
  const jsonLd = JSON.stringify(item ? catalogProductGraph(item, pricesOn) : {}).replace(/</g, "\\u003c");
  const rushOn = sku.rushEligible && elaverixRushEnabled(getDb());
  const specs = elaverixSpecsForDisplay(sku.specs, rushOn);
  const leadLine = elaverixLeadLine(rushOn);
  return (
    <div className="teak-aisle-product">
      <article className="ap-product-page sku-buy-block">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
        <ElaverixStage sku={sku.sku} src={sku.image.src} alt={sku.image.alt} />
        <div className="sku-buy-col">
          <h1>{sku.name}</h1>
          <div className="ap-chip-row">
            <p className="ap-sold-chip">{ELAVERIX_SELLER_LINE}</p>
            <p className="ap-sku">{sku.sku}</p>
          </div>
          <p className="ap-facts">{ELAVERIX_MAKER_LINE}</p>
          <div className="ap-offer">
            {pricesOn ? <p className="ap-price sku-price">{formatElaverixPrice(sku.priceCents)}</p> : null}
            {shippingLine ? <p className="sku-ship-badge">{shippingLine}</p> : null}
          </div>
          <TeakCheckout
            productId={sku.sku}
            closed={checkoutClosed}
            closedLine={assayCheckoutPaused(sku.sku) ? ASSAY_PAUSED_CHECKOUT : ELAVERIX_CHECKOUT_CLOSED_LINE}
            supportEmail={supportAddress()}
            canOrder
            paymentNote={paymentNote === TEAK_CARD_CHARGE_LINE ? null : paymentNote}
            shippingLine={null}
            holidayNote={null}
            deliveryLine={ELAVERIX_DELIVERY_ESTIMATE}
            payDisabled={paymentNote === TEAK_PAYMENT_UNAVAILABLE_LINE}
            priceLabel={pricesOn ? formatElaverixPrice(sku.priceCents) : null}
            personalizationLabel={sku.personalizationLabel}
            personalizationHelper={sku.personalizationHelper}
            personalizationPlaceholder={ELAVERIX_PERSONALIZATION_PLACEHOLDER}
            personalizationReminder={sku.personalization !== "none" ? ELAVERIX_PERSONALIZATION_REMINDER : null}
            rushLabel={rushOn ? ELAVERIX_RUSH_LABEL : null}
          />
          {pricesOn ? <VerifiedFacts sku={sku.sku} /> : null}
          <MakersLedger sku={sku.sku} />
          <p className="ap-facts">{sku.description}</p>
          <ul className="ap-benefit-rows">
            {specs.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <p className="ap-facts">{leadLine}</p>
          <p className="ap-facts">{elaverixReturnsShopperLine(sku.sku).replaceAll("{SUPPORT_EMAIL}", supportAddress())}</p>
        </div>
      </article>
    </div>
  );
}
