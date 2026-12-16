"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { CountyField } from "@/components/county-field";
import { ProductFrame } from "@/components/product-frame";
import { Prop65Warning } from "@/components/prop65-warning";
import { ShareToX } from "@/components/share-to-x";
import { useReveal } from "@/components/reveal";
import { CheckoutPolicies } from "@/components/shop-footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { isStripeCheckoutUrl } from "@/lib/checkout-url";
import { formatCheckDate } from "@/lib/honest-price";
import { money } from "@/lib/money";
import { QA_CHECKOUT_PRODUCT_ID } from "@/lib/qa-checkout";
import { QA_TEST_BANNER, SAMPLE_UNAVAILABLE, UNCONFIRMED_BUTTON, UNCONFIRMED_LABEL } from "@/lib/shelf-copy";
import { productShipLine, SHOPPER_PLACE, shopperDescription, shopperMayNameUsSupplier } from "@/lib/order-facts";
import { aisleBySlug, aisleByTitle } from "@/lib/aisles";
import { nightWorldBySlug, nightWorldByTitle, nightWorldForListing, nightWorldVars } from "@/lib/night-worlds";
import { RETURN_WINDOW_DAYS } from "@/lib/policies";
import { SOLD_OUT_LABEL } from "@/lib/sold-out-label";
import { PRICE_NOT_AVAILABLE } from "@/lib/anderson-copy";
import { checkoutGate } from "@/lib/checkout-gate";
import { productIsPackshot } from "@/lib/shop-packshot";

export type ProductListing = {
  productId: string;
  sku: string;
  title: string;
  description: string;
  priceCents?: number;
  image: string;
  supplierName: string;
  supplierOrigin?: string;
  shipDaysMin?: number;
  shipDaysMax?: number;
  madeInUsa?: boolean;
  shelf?: string;
  sample?: boolean;
  shipsFrom?: string | null;
  supplierUsConfirmed?: boolean;
  deliveryTime?: string | null;
  whyWePicked?: string | null;
  brand?: string | null;
  whyItCosts?: string | null;
  checkedBy?: string | null;
  checkedOn?: string | null;
  checkedNote?: string | null;
  kind?: "bundle";
  includes?: { productId: string; title: string }[];
  aisle?: string | null;
  packshot?: boolean | null;
};

export type ProductVariantChoice = {
  id: string;
  label: string;
  soldOut: boolean;
  unitsLeft: number | null;
};

function productAisleCrumb(listing: ProductListing) {
  const slug = listing.kind === "bundle" ? "bundles" : listing.aisle?.trim() ?? "";
  if (!slug) return null;
  const aisle = aisleBySlug(slug) ?? aisleByTitle(slug);
  if (aisle) return { name: aisle.title, href: `/shop?aisle=${aisle.slug}` };
  const world = nightWorldBySlug(slug) ?? nightWorldByTitle(slug);
  if (world) return { name: world.title, href: `/shop?aisle=${world.slug}` };
  return { name: slug, href: null };
}

export function ProductBuy({
  listing,
  returnNote,
  shareHref,
  held = false,
  unconfirmed = false,
  shipWindow,
  showReturnAddress = false,
  nameUsSupplier,
  stock,
  showPrices = false,
  locked = false,
  woodWarning = false,
  checkoutRefused,
  paymentNote = null,
  shippingLine = null,
  deliveryLine = null,
  holidayNote = null,
  payDisabled = false,
  detailsReady = false,
  initialPostal = "",
}: {
  listing: ProductListing;
  returnNote: string;
  shareHref: string;
  held?: boolean;
  unconfirmed?: boolean;
  shipWindow?: string;
  showReturnAddress?: boolean;
  nameUsSupplier?: boolean;
  stock?: { unitsLeft: number | null; variants: ProductVariantChoice[] };
  showPrices?: boolean;
  locked?: boolean;
  woodWarning?: boolean;
  /** Server-evaluated. Client code must not re-read CHECKOUT_OPEN. */
  checkoutRefused?: boolean;
  paymentNote?: string | null;
  shippingLine?: string | null;
  deliveryLine?: string | null;
  holidayNote?: string | null;
  payDisabled?: boolean;
  detailsReady?: boolean;
  initialPostal?: string;
}) {
  const pricesOn = showPrices;
  const formReveal = useReveal<HTMLFormElement>(1);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [qty, setQty] = useState(1);
  const [variantId, setVariantId] = useState("");
  const variants = stock?.variants ?? [];
  const selected = variants.find((item) => item.id === variantId) ?? variants.find((item) => !item.soldOut) ?? variants[0] ?? null;
  const unitsLeft = selected ? selected.unitsLeft : (stock?.unitsLeft ?? null);
  const soldOut = selected ? selected.soldOut : unitsLeft != null && unitsLeft <= 0;
  const maxQty = unitsLeft == null ? 5 : Math.min(5, Math.max(1, unitsLeft));
  const qtyShown = unitsLeft != null && unitsLeft > 0 ? Math.min(qty, maxQty) : qty;
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [line1, setLine1] = useState("");
  const [city, setCity] = useState("");
  const [region, setRegion] = useState("");
  const [postal, setPostal] = useState(initialPostal);
  const [county, setCounty] = useState("");
  const [details, setDetails] = useState(detailsReady);
  const nameRef = useRef<HTMLInputElement>(null);
  const check =
    listing.checkedBy && listing.checkedOn && listing.checkedNote
      ? { by: listing.checkedBy, on: listing.checkedOn, note: listing.checkedNote }
      : null;
  const notes = Boolean(listing.whyItCosts || check);
  const world = nightWorldForListing(listing);
  const worldStyle = world ? (nightWorldVars(world) as CSSProperties) : undefined;
  const aisleCrumb = productAisleCrumb(listing);
  const shipping = shipWindow ?? productShipLine(listing);
  const buyClosed = checkoutRefused ?? checkoutGate.refused();
  const coming = !held && !soldOut && !locked && (unconfirmed || !pricesOn);
  const blocked = held || unconfirmed || soldOut || locked || !pricesOn || buyClosed;
  const namePlace = nameUsSupplier ?? shopperMayNameUsSupplier(listing);

  useEffect(() => {
    if (details) nameRef.current?.focus();
  }, [details]);

  async function checkout(event: FormEvent) {
    event.preventDefault();
    if (payDisabled || held || unconfirmed || soldOut || locked || !pricesOn || buyClosed) return;
    if (!details) {
      setPending(true);
      setError(null);
      const response = await fetch("/api/store/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: listing.productId,
          qty: qtyShown,
          ...(selected ? { variantId: selected.id } : {}),
        }),
      });
      const cart = (await response.json().catch(() => null)) as { error?: string; qty?: number } | null;
      setPending(false);
      if (!response.ok) {
        setError(cart?.error ?? "Checkout didn't open. Take a quick look at the form and try again.");
        return;
      }
      if (cart && typeof cart.qty === "number" && Number.isInteger(cart.qty) && cart.qty >= 1 && cart.qty < qtyShown) {
        setQty(cart.qty);
      }
      setDetails(true);
      return;
    }
    setPending(true);
    setError(null);
    const response = await fetch("/api/store/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productId: listing.productId,
        qty: qtyShown,
        ...(selected ? { variantId: selected.id } : {}),
        name,
        email,
        line1,
        city,
        region,
        postal,
        country: "US",
        county,
      }),
    });
    const data = (await response.json().catch(() => null)) as { url?: string; error?: string } | null;
    if (!response.ok || !data?.url || !isStripeCheckoutUrl(data.url)) {
      setError(data?.error ?? "Checkout didn't open. Take a quick look at the form and try again.");
      setPending(false);
      return;
    }
    window.location.assign(data.url);
  }

  const qaCheckout = listing.productId === QA_CHECKOUT_PRODUCT_ID;

  return (
    <div className="product-page">
      {qaCheckout ? (
        <p className="status-chip qa-test-band" role="status">
          {QA_TEST_BANNER}
        </p>
      ) : null}
      <div className="product-photo">
        <div className="product-stage" data-world={world?.slug} style={worldStyle}>
          <ProductFrame
            src={listing.image}
            alt={listing.title}
            sizes="(min-width: 1024px) 560px, 100vw"
            priority
            packshot={productIsPackshot(listing.productId, listing)}
          />
        </div>
      </div>
      <div className="product-copy">
        <nav className="product-crumb" aria-label="Breadcrumb">
          <Link href="/shop" className="product-crumb-shop">
            ‹ Shop
          </Link>
          {aisleCrumb ? (
            <>
              <span className="product-crumb-sep" aria-hidden="true">
                /
              </span>
              {aisleCrumb.href ? (
                <Link href={aisleCrumb.href} className="product-crumb-aisle">
                  {aisleCrumb.name}
                </Link>
              ) : (
                <span className="product-crumb-aisle">{aisleCrumb.name}</span>
              )}
            </>
          ) : null}
        </nav>
        <p className="product-sku">{listing.sku}</p>
        {listing.brand ? <p className="product-brand">{listing.brand}</p> : null}
        <h1 className="product-title">{listing.title}</h1>
        {pricesOn || listing.sample || locked ? (
          <div className="product-price-row">
            {locked ? (
              <p className="shop-card-price" aria-hidden="true">{PRICE_NOT_AVAILABLE}</p>
            ) : pricesOn && listing.priceCents != null ? (
              <p className="product-price">{money(listing.priceCents / 100)}</p>
            ) : null}
            {listing.sample ? <span className="product-sample">Sample</span> : null}
          </div>
        ) : null}
        <p className="product-desc">{shopperDescription(listing.description)}</p>
        <form {...formReveal} onSubmit={checkout} className="product-checkout">
          <div className="product-buy">
            {paymentNote ? (
              <p className="status-chip qa-test-band" role="status">
                {paymentNote}
              </p>
            ) : null}
            {shippingLine ? <p className="product-note">{shippingLine}</p> : null}
            {deliveryLine ? <p className="product-note">{deliveryLine}</p> : null}
            {holidayNote ? <p className="product-note">{holidayNote}</p> : null}
            {woodWarning ? <Prop65Warning /> : null}
            {variants.length > 0 ? (
              <label className="product-qty-field">
                <span className="sr-only">{listing.title}</span>
                <select
                  className="h-12 w-full rounded-lg border border-input bg-background px-3 text-base text-foreground"
                  aria-label={listing.title}
                  value={selected?.id ?? ""}
                  onChange={(event) => setVariantId(event.target.value)}
                >
                  {variants.map((item) => (
                    <option key={item.id} value={item.id} disabled={item.soldOut}>
                      {item.soldOut ? `${item.label} (${SOLD_OUT_LABEL})` : item.label}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            {soldOut ? null : (
              <label className="product-qty-field">
                Quantity
                <Input
                  className="product-qty"
                  type="number"
                  min={1}
                  max={maxQty}
                  value={qtyShown}
                  disabled={blocked}
                  aria-disabled={blocked}
                  onChange={(event) => setQty(Number(event.target.value))}
                />
              </label>
            )}
            {held ? (
              <button type="button" className="sample-hold" disabled aria-disabled="true">
                {SAMPLE_UNAVAILABLE}
              </button>
            ) : coming ? (
              <>
                <p className="text-sm font-medium text-muted-foreground">{UNCONFIRMED_LABEL}</p>
                <button type="button" className="sample-hold" disabled aria-disabled="true">
                  {UNCONFIRMED_BUTTON}
                </button>
              </>
            ) : soldOut ? (
              <button type="button" className="sample-hold" disabled aria-disabled="true">
                {SOLD_OUT_LABEL}
              </button>
            ) : locked ? (
              <button type="button" className="product-pay" disabled aria-disabled="true">
                {PRICE_NOT_AVAILABLE}
              </button>
            ) : buyClosed || details ? null : (
              <Button type="submit" className="product-pay" disabled={pending || payDisabled} aria-disabled={payDisabled ? true : undefined}>
                Continue to checkout
              </Button>
            )}
            {error && !details ? (
              <p className="text-base text-late" role="alert" aria-live="assertive">
                {error}
              </p>
            ) : null}
          </div>
          {blocked ? null : <p className="product-pay-line">You pay right here on xvaisle.com.</p>}
          {details && !blocked ? (
            <div className="product-details">
              <h2 className="product-checkout-label">Checkout</h2>
              <label className="product-field">
                Name
                <Input ref={nameRef} className="h-12" value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" required />
              </label>
              <label className="product-field">
                Email
                <Input className="h-12" type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required />
              </label>
              <label className="product-field">
                Street
                <Input className="h-12" value={line1} onChange={(event) => setLine1(event.target.value)} autoComplete="address-line1" required />
              </label>
              <label className="product-field">
                City
                <Input className="h-12" value={city} onChange={(event) => setCity(event.target.value)} autoComplete="address-level2" required />
              </label>
              <label className="product-field">
                State
                <Input className="h-12" value={region} onChange={(event) => setRegion(event.target.value)} autoComplete="address-level1" required />
              </label>
              <label className="product-field">
                Postal code
                <Input className="h-12" value={postal} onChange={(event) => setPostal(event.target.value)} autoComplete="postal-code" required />
              </label>
              <CountyField postal={postal} county={county} onCounty={setCounty} />
              {error ? (
                <p className="text-base text-late" role="alert" aria-live="assertive">
                  {error}
                </p>
              ) : null}
              <Button type="submit" disabled={pending || payDisabled} aria-disabled={payDisabled ? true : undefined} className="product-pay">
                {pending ? "Opening checkout…" : `Pay ${money(((listing.priceCents ?? 0) * qtyShown) / 100)}`}
              </Button>
            </div>
          ) : null}
        </form>
        {listing.shelf === "small" ? <p className="product-note">This is a small business.</p> : null}
        {listing.kind === "bundle" && listing.includes && listing.includes.length > 0 ? (
          <div className="product-extra">
            <p className="text-sm font-medium text-muted-foreground">In this bundle</p>
            <ul className="mt-2 space-y-1">
              {listing.includes.map((piece) => (
                <li key={piece.productId}>
                  <Link href={`/shop/${piece.productId}`} className="tap-link underline underline-offset-4">
                    {piece.title}
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-sm text-muted-foreground">One price for the whole bundle. The pieces ship to you together.</p>
          </div>
        ) : null}
        {listing.whyWePicked ? (
          <aside className="earned-card" style={worldStyle}>
            <h2 className="text-xl">Why it earned its place</h2>
            <p className="mt-2 whitespace-pre-wrap text-base leading-relaxed">{listing.whyWePicked}</p>
          </aside>
        ) : null}
        {notes ? (
          <dl className="product-notes">
            {listing.whyItCosts ? (
              <div className="product-extra">
                <dt className="text-sm font-medium text-muted-foreground">Why it costs this</dt>
                <dd className="mt-1 whitespace-pre-wrap">{listing.whyItCosts}</dd>
              </div>
            ) : null}
            {check ? (
              <div className="product-extra">
                <dt className="text-sm font-medium text-muted-foreground">Checked by XV</dt>
                <dd className="mt-1 whitespace-pre-wrap">
                  {check.by} on {formatCheckDate(check.on)}. {check.note}
                </dd>
              </div>
            ) : null}
          </dl>
        ) : null}
        <section className="product-extra">
          <h2 className="text-lg">Shipping & returns</h2>
          <dl className="mt-3 space-y-3 text-base">
            {namePlace ? (
              <div>
                <dd className="mt-1">{SHOPPER_PLACE}</dd>
              </div>
            ) : null}
            <div>
              <dt className="text-sm font-medium text-muted-foreground">Shipping</dt>
              <dd className="mt-1">{shipping}</dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-muted-foreground">Returns</dt>
              <dd className="mt-1">You can start a return within {RETURN_WINDOW_DAYS} days of delivery.</dd>
            </div>
            {showReturnAddress ? (
              <div>
                <dt className="text-sm font-medium text-muted-foreground">Return address</dt>
                <dd className="mt-1">{returnNote}</dd>
              </div>
            ) : null}
          </dl>
        </section>
        <div className="product-links link-row">
          <ShareToX href={shareHref} />
        </div>
        <CheckoutPolicies />
      </div>
    </div>
  );
}
