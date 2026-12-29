"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { CountyField } from "@/components/county-field";
import { PRICE_NOT_AVAILABLE, TEAK_NOT_ORDERABLE, TEAK_SECURE_CHECKOUT_LINE } from "@/lib/anderson-copy";
import { ADD_TO_CART_LABEL } from "@/lib/aisle-pages";

/** Posts to the existing store checkout. Stripe stays on whatever key the server already has (test keys only unless STRIPE_ALLOW_LIVE is set). */
export function TeakCheckout({
  productId,
  closed,
  closedLine,
  supportEmail,
  canOrder = true,
  paymentNote = null,
  shippingLine = null,
  holidayNote = null,
  deliveryLine = null,
  payDisabled = false,
  detailsReady = false,
  initialPostal = "",
  priceLabel = null,
  trustLine = true,
  afterBuy = null,
  personalizationLabel = null,
  personalizationHelper = null,
  personalizationPlaceholder = null,
  personalizationReminder = null,
  rushLabel = null,
  phoneLabel = null,
}: {
  productId: string;
  closed: boolean;
  closedLine: string;
  supportEmail: string;
  canOrder?: boolean;
  paymentNote?: string | null;
  shippingLine?: string | null;
  holidayNote?: string | null;
  deliveryLine?: string | null;
  payDisabled?: boolean;
  detailsReady?: boolean;
  initialPostal?: string;
  priceLabel?: string | null;
  trustLine?: boolean;
  afterBuy?: ReactNode;
  personalizationLabel?: string | null;
  personalizationHelper?: string | null;
  personalizationPlaceholder?: string | null;
  personalizationReminder?: string | null;
  rushLabel?: string | null;
  phoneLabel?: string | null;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [details, setDetails] = useState(detailsReady);
  const [qty, setQty] = useState(1);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [line1, setLine1] = useState("");
  const [city, setCity] = useState("");
  const [region, setRegion] = useState("");
  const [postal, setPostal] = useState(initialPostal);
  const [county, setCounty] = useState("");
  const [personalization, setPersonalization] = useState("");
  const [rush, setRush] = useState(false);
  const [phone, setPhone] = useState("");

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (payDisabled) return;
    setPending(true);
    setError(null);
    if (!details) {
      const response = await fetch("/api/store/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId, qty }),
      });
      const cart = (await response.json().catch(() => null)) as { error?: string } | null;
      setPending(false);
      if (!response.ok) {
        setError(cart?.error ?? "Checkout didn't open. Take a quick look at the form and try again.");
        return;
      }
      setDetails(true);
      return;
    }
    const response = await fetch("/api/store/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productId,
        qty,
        name,
        email,
        line1,
        city,
        region,
        postal,
        country: "US",
        county,
        ...(personalizationLabel ? { personalization } : {}),
        ...(rushLabel ? { rush } : {}),
        ...(phoneLabel ? { phone } : {}),
      }),
    });
    const data = (await response.json().catch(() => null)) as { url?: string; error?: string } | null;
    setPending(false);
    if (!response.ok || !data?.url) {
      setError(data?.error ?? "Checkout didn't open. Take a quick look at the form and try again.");
      return;
    }
    window.location.assign(data.url);
  }

  if (closed) {
    const [before] = closedLine.split("{SUPPORT_EMAIL}");
    return (
      <form className="ap-checkout ap-closed-panel">
        <p className="ap-closed">{before.trimEnd()}</p>
        <p className="ap-closed-mail">
          <a className="tap-target" href={`mailto:${supportEmail}`}>
            {supportEmail}
          </a>
        </p>
      </form>
    );
  }

  if (!canOrder) {
    return (
      <form className="ap-checkout ap-closed-panel">
        <p className="ap-closed">{TEAK_NOT_ORDERABLE}</p>
        <button type="button" className="ap-buy" disabled aria-disabled="true">
          {PRICE_NOT_AVAILABLE}
        </button>
      </form>
    );
  }

  return (
    <>
      <form className="ap-checkout" id="teak-buy-form" onSubmit={onSubmit}>
        {paymentNote ? (
          <p className="status-chip qa-test-band" role="status">
            {paymentNote}
          </p>
        ) : null}
        {shippingLine ? <p className="ap-facts">{shippingLine}</p> : null}
        {holidayNote ? <p className="ap-facts">{holidayNote}</p> : null}
        <div className="sku-buy-row">
          {deliveryLine ? <p className="sku-delivery">{deliveryLine}</p> : null}
          <label className="ap-qty">
            Quantity
            <input
              className="ap-qty-input"
              type="number"
              min={1}
              max={5}
              value={qty}
              onChange={(event) => setQty(Number(event.target.value))}
            />
          </label>
        </div>
        {personalizationLabel ? (
          <label className="ap-personalization">
            {personalizationLabel}
            <input
              value={personalization}
              onChange={(event) => setPersonalization(event.target.value)}
              maxLength={30}
              placeholder={personalizationPlaceholder ?? undefined}
              required
              autoComplete="off"
            />
            {personalizationHelper ? <span className="ap-facts">{personalizationHelper}</span> : null}
            {personalizationReminder ? <span className="ap-facts">{personalizationReminder}</span> : null}
          </label>
        ) : null}
        {rushLabel ? (
          <label className="ap-rush">
            <input type="checkbox" checked={rush} onChange={(event) => setRush(event.target.checked)} />
            {rushLabel}
          </label>
        ) : null}
        {details ? (
          <div className="ap-ship">
            <label>
              Name
              <input value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" required />
            </label>
            <label>
              Email
              <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required />
            </label>
            {phoneLabel ? (
              <label>
                {phoneLabel}
                <input
                  type="tel"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  autoComplete="tel"
                  required
                />
              </label>
            ) : null}
            <label>
              Street
              <input value={line1} onChange={(event) => setLine1(event.target.value)} autoComplete="address-line1" required />
            </label>
            <label>
              City
              <input value={city} onChange={(event) => setCity(event.target.value)} autoComplete="address-level2" required />
            </label>
            <label>
              State
              <input value={region} onChange={(event) => setRegion(event.target.value)} autoComplete="address-level1" required />
            </label>
            <label>
              Postal code
              <input value={postal} onChange={(event) => setPostal(event.target.value)} autoComplete="postal-code" required />
            </label>
            <CountyField postal={postal} county={county} onCounty={setCounty} />
          </div>
        ) : null}
        <button
          className="ap-buy"
          type="submit"
          data-buy-cta=""
          disabled={pending || payDisabled}
          aria-disabled={payDisabled ? true : undefined}
        >
          {ADD_TO_CART_LABEL}
        </button>
        {trustLine && !payDisabled ? <p className="sku-trust">{TEAK_SECURE_CHECKOUT_LINE}</p> : null}
        {afterBuy}
        {error ? (
          <p className="ap-alert" role="alert">
            {error}
          </p>
        ) : null}
      </form>
      {priceLabel ? (
        <div className="sku-sticky-buy" data-sticky-buy="">
          <div className="sku-sticky-copy">
            <p className="sku-sticky-price">{priceLabel}</p>
            <p className="sku-sticky-ship">Shipping included</p>
          </div>
          <button
            className="ap-buy sku-sticky-cta"
            type="submit"
            form="teak-buy-form"
            disabled={pending || payDisabled}
            aria-disabled={payDisabled ? true : undefined}
          >
            {ADD_TO_CART_LABEL}
          </button>
        </div>
      ) : null}
    </>
  );
}
