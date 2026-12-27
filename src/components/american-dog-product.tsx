import { MakersLedger } from "@/components/assay-well";
import { VerifiedFacts } from "@/components/verified-facts";
import { TeakCheckout } from "@/components/teak-checkout";
import { AmericanDogStage } from "@/components/american-dog-stage";
import { shopperSkuCheckoutRefused } from "@/lib/teak-buy";
import { shopperMaySeePrice } from "@/lib/server/price-visibility";
import { shopperCardCharge, storeCheckoutAddsShippingCharge } from "@/lib/server/stripe";
import { showShopPrices } from "@/lib/shop-prices";
import { TEAK_CARD_CHARGE_LINE, TEAK_PAYMENT_UNAVAILABLE_LINE, teakPaymentNote, teakShippingIncludedLine } from "@/lib/teak-shopper-lines";
import { supportAddress } from "@/lib/signup-copy";
import {
  AMERICAN_DOG_CHECKOUT_CLOSED_LINE,
  AMERICAN_DOG_DELIVERY_ESTIMATE,
  AMERICAN_DOG_FULFILLED_NOTE,
  AMERICAN_DOG_RETURNS_LINE,
  AMERICAN_DOG_SELLER_LINE,
  formatAmericanDogPrice,
  type AmericanDogSku,
} from "@/lib/american-dog";
import { catalogItemBySku, catalogProductGraph } from "@/lib/agent-catalog";
import { assayCheckoutPaused } from "@/lib/assay-live";
import { ASSAY_PAUSED_CHECKOUT } from "@/lib/assay-records";

export function AmericanDogProduct({
  sku,
  origin: _origin,
  showPrices = showShopPrices(),
}: {
  sku: AmericanDogSku;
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
  return (
    <div className="teak-aisle-product">
      <article className="ap-product-page sku-buy-block">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
        <AmericanDogStage sku={sku.sku} src={sku.image.src} alt={sku.image.alt} />
        <div className="sku-buy-col">
          <h1>{sku.name}</h1>
          <div className="ap-chip-row">
            <p className="ap-sold-chip">{AMERICAN_DOG_SELLER_LINE}</p>
            <p className="ap-sku">{sku.sku}</p>
          </div>
          <div className="ap-offer">
            {pricesOn ? <p className="ap-price sku-price">{formatAmericanDogPrice(sku.priceCents)}</p> : null}
            {shippingLine ? <p className="sku-ship-badge">{shippingLine}</p> : null}
          </div>
          <TeakCheckout
            productId={sku.sku}
            closed={checkoutClosed}
            closedLine={assayCheckoutPaused(sku.sku) ? ASSAY_PAUSED_CHECKOUT : AMERICAN_DOG_CHECKOUT_CLOSED_LINE}
            supportEmail={supportAddress()}
            canOrder
            paymentNote={paymentNote === TEAK_CARD_CHARGE_LINE ? null : paymentNote}
            shippingLine={null}
            holidayNote={null}
            deliveryLine={AMERICAN_DOG_DELIVERY_ESTIMATE}
            payDisabled={paymentNote === TEAK_PAYMENT_UNAVAILABLE_LINE}
            priceLabel={pricesOn ? formatAmericanDogPrice(sku.priceCents) : null}
          />
          {pricesOn ? <VerifiedFacts sku={sku.sku} /> : null}
          <MakersLedger sku={sku.sku} />
          <p className="ap-facts">{sku.description}</p>
          <ul className="ap-benefit-rows">
            {sku.specs.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <p className="ap-facts">{AMERICAN_DOG_FULFILLED_NOTE}</p>
          <p className="ap-facts">{AMERICAN_DOG_RETURNS_LINE.replaceAll("{SUPPORT_EMAIL}", supportAddress())}</p>
        </div>
      </article>
    </div>
  );
}
