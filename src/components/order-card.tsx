"use client";

import type { ReactNode } from "react";
import { FindShare } from "@/components/find-share";
import { SHOPPER_PLACE, shippingRowLabel } from "@/lib/order-facts";
import { orderChargeCents } from "@/lib/order-total";
import { RETURNS_EMAILED } from "@/lib/return-address";

export type OrderCardFacts = {
  number: string;
  title: string;
  qty?: number | null;
  amountCents?: number | null;
  taxCents?: number | null;
  rushCents?: number | null;
  personalization?: string | null;
  rush?: boolean | null;
  taxLabel?: string | null;
  shipsFrom?: string | null;
  eta?: string | null;
  carrier?: string | null;
  trackingNumber?: string | null;
  status?: string | null;
  deliveredAt?: number | null;
  returnAddress?: string | null;
  productId?: string | null;
};

function money(cents: number) {
  return `$${(cents / 100).toFixed(2)}`;
}

export function OrderCard({ facts, children }: { facts: OrderCardFacts; children?: ReactNode }) {
  const shipsFrom = facts.shipsFrom?.trim() || null;
  const shipping = shippingRowLabel(facts);
  const returns = facts.returnAddress?.trim() || RETURNS_EMAILED;
  const tax = facts.taxCents ?? 0;
  const subtotal = facts.amountCents;
  const rushCents = facts.rushCents ?? 0;
  const paid = subtotal != null ? orderChargeCents(subtotal, tax, rushCents) : null;
  return (
    <section className="order-sheet">
      <p className="font-mono text-xs tracking-wide text-primary">{facts.number}</p>
      <h2 className="mt-2 text-2xl font-semibold tracking-tight">{facts.title}</h2>
      <dl className="mt-5 grid gap-4 sm:grid-cols-2">
        {facts.qty != null ? (
          <div>
            <dt className="text-xs tracking-wide text-muted-foreground">Qty</dt>
            <dd className="mt-1">{facts.qty}</dd>
          </div>
        ) : null}
        {facts.personalization ? (
          <div className="sm:col-span-2">
            <dt className="text-xs tracking-wide text-muted-foreground">Personalization</dt>
            <dd className="mt-1">{facts.personalization}</dd>
          </div>
        ) : null}
        {facts.rush != null ? (
          <div>
            <dt className="text-xs tracking-wide text-muted-foreground">Rush</dt>
            <dd className="mt-1">{facts.rush ? "YES" : "no"}</dd>
          </div>
        ) : null}
        {rushCents > 0 ? (
          <div>
            <dt className="text-xs tracking-wide text-muted-foreground">Rush order</dt>
            <dd className="mt-1">{money(rushCents)}</dd>
          </div>
        ) : null}
        {subtotal != null && tax > 0 ? (
          <div>
            <dt className="text-xs tracking-wide text-muted-foreground">Item</dt>
            <dd className="mt-1">{money(subtotal)}</dd>
          </div>
        ) : null}
        {tax > 0 ? (
          <div>
            <dt className="text-xs tracking-wide text-muted-foreground">Tax</dt>
            <dd className="mt-1">
              {money(tax)}
              {facts.taxLabel ? ` · ${facts.taxLabel}` : ""}
            </dd>
          </div>
        ) : null}
        {paid != null ? (
          <div>
            <dt className="text-xs tracking-wide text-muted-foreground">Paid</dt>
            <dd className="mt-1">{money(paid)}</dd>
          </div>
        ) : null}
        {shipsFrom ? (
          <div className="sm:col-span-2">
            <dd className="mt-1">{SHOPPER_PLACE}</dd>
          </div>
        ) : null}
        {shipping ? (
          <div>
            <dt className="text-xs tracking-wide text-muted-foreground">Shipping</dt>
            <dd className="mt-1">{shipping}</dd>
          </div>
        ) : null}
      </dl>
      <p className="mt-5 text-xs tracking-wide text-muted-foreground">Returns</p>
      <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed">{returns}</p>
      {facts.productId ? (
        <div className="mt-5">
          <FindShare title={facts.title} productId={facts.productId} />
        </div>
      ) : null}
      {children ? <div className="mt-6">{children}</div> : null}
    </section>
  );
}
