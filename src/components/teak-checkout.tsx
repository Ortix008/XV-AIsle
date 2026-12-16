"use client";

import { useState, type FormEvent } from "react";
import { CountyField } from "@/components/county-field";
import { PRICE_NOT_AVAILABLE, TEAK_NOT_ORDERABLE } from "@/lib/anderson-copy";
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
  payDisabled = false,
  detailsReady = false,
  initialPostal = "",
}: {
  productId: string;
  closed: boolean;
  closedLine: string;
  supportEmail: string;
  canOrder?: boolean;
  paymentNote?: string | null;
  shippingLine?: string | null;
  holidayNote?: string | null;
  payDisabled?: boolean;
  detailsReady?: boolean;
  initialPostal?: string;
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
      body: JSON.stringify({ productId, qty, name, email, line1, city, region, postal, country: "US", county }),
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
    <form className="ap-checkout" onSubmit={onSubmit}>
      {paymentNote ? (
        <p className="status-chip qa-test-band" role="status">
          {paymentNote}
        </p>
      ) : null}
      {shippingLine ? <p className="ap-facts">{shippingLine}</p> : null}
      {holidayNote ? <p className="ap-facts">{holidayNote}</p> : null}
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
      <button className="ap-buy" type="submit" disabled={pending || payDisabled} aria-disabled={payDisabled ? true : undefined}>
        {ADD_TO_CART_LABEL}
      </button>
      {error ? (
        <p className="ap-alert" role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}
