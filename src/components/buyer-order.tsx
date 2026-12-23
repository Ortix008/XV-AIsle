"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { AisleHero } from "@/components/aisle-hero";
import { OrderCard } from "@/components/order-card";
import { OrderDeliveryNote } from "@/components/order-delivery-note";
import { ORDER_DAMAGE_LINE } from "@/lib/anderson-copy";
import { formatISODate } from "@/lib/business-days";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { QA_TEST_BANNER } from "@/lib/shelf-copy";
import Link from "next/link";

type Receipt = {
  number: string;
  title: string;
  qty: number;
  amountCents: number;
  taxCents?: number | null;
  rushCents?: number | null;
  personalization?: string | null;
  rush?: boolean | null;
  taxLabel?: string | null;
  shipsFrom: string | null;
  eta: string | null;
  productId: string;
  status: string;
  deliveredAt: number | null;
  carrier: string | null;
  trackingNumber: string | null;
  buyerConfirmedAt: number | null;
  buyerDisputeOpen: boolean;
  windowEndsAt: number | null;
  damageWindowEndsAt: number | null;
  returnAddress: string | null;
};

type DelayOffer = {
  number: string;
  title: string;
  expectedOn: string | null;
  refundRequestedAt: number | null;
  refundDueAt: number | null;
  refundedAt: number | null;
};

function OrderBody({ supportEmail }: { supportEmail: string }) {
  const params = useSearchParams();
  const delayToken = params.get("delay") ?? "";
  const token = params.get("token") ?? "";
  const [delay, setDelay] = useState<DelayOffer | null>(null);
  const [order, setOrder] = useState<Receipt | null>(null);
  const [testBanner, setTestBanner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(
    token || delayToken ? null : "This page needs the link from your receipt.",
  );
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!delayToken) return;
    let cancel = false;
    fetch(`/api/store/delay?token=${encodeURIComponent(delayToken)}`)
      .then(async (response) => {
        if (cancel) return;
        const data = (await response.json().catch(() => null)) as { order?: DelayOffer; error?: string } | null;
        if (!response.ok || !data?.order) {
          setError(data?.error ?? "That refund link does not match an order.");
          return;
        }
        setDelay(data.order);
      })
      .catch(() => {
        if (!cancel) setError("That refund link does not match an order.");
      });
    return () => {
      cancel = true;
    };
  }, [delayToken]);

  useEffect(() => {
    if (!token || delayToken) return;
    let cancel = false;
    fetch(`/api/store/receipt?token=${encodeURIComponent(token)}`)
      .then(async (response) => {
        if (cancel) return;
        const data = (await response.json().catch(() => null)) as { order?: Receipt; error?: string; testBanner?: string | null } | null;
        if (!response.ok || !data?.order) {
          setError(data?.error ?? "That receipt link does not match an order.");
          return;
        }
        setOrder(data.order);
        setTestBanner(data.testBanner === QA_TEST_BANNER ? QA_TEST_BANNER : null);
      })
      .catch(() => {
        if (!cancel) setError("That receipt link does not match an order.");
      });
    return () => {
      cancel = true;
    };
  }, [token, delayToken]);

  async function requestRefund() {
    setPending(true);
    setError(null);
    const response = await fetch("/api/store/delay", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: delayToken }),
    });
    const data = (await response.json().catch(() => null)) as { order?: DelayOffer; error?: string } | null;
    setPending(false);
    if (data?.order) setDelay(data.order);
    if (!response.ok) {
      setError(data?.error ?? "The refund did not go through.");
      return;
    }
    if (!data?.order) {
      setError("The refund did not go through.");
      return;
    }
  }

  async function send(action: "confirm" | "dispute") {
    setPending(true);
    setError(null);
    const response = await fetch("/api/store/receipt", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, action, note }),
    });
    const data = (await response.json().catch(() => null)) as { order?: Receipt; error?: string } | null;
    setPending(false);
    if (!response.ok || !data?.order) {
      setError(data?.error ?? "That update did not save.");
      return;
    }
    setOrder(data.order);
  }

  return (
    <>
      <AisleHero
        kicker="Order"
        title={delay ? "Your order is delayed" : "Your delivery"}
        lede={error}
      />
      {delay ? (
        <div className="order-sheet-wrap">
          <section className="order-sheet space-y-3 text-base">
          <p>
            <span className="font-mono text-xs">{delay.number}</span>
            <span className="ml-2 font-medium">{delay.title}</span>
          </p>
          <p>
            {delay.expectedOn
              ? `The new expected date is ${formatISODate(delay.expectedOn)}.`
              : "We do not have a new ship date yet."}
          </p>
          <p className="text-muted-foreground">
            You can take a full refund instead. If you choose it, the charge is refunded in Stripe within 7 working days.
          </p>
          {delay.refundedAt ? (
            <p>The refund is in. It was sent within 7 working days of your request.</p>
          ) : delay.refundRequestedAt ? (
            <p>
              The refund is requested
              {delay.refundDueAt ? ` and is due by ${new Date(delay.refundDueAt).toLocaleDateString()}.` : "."}
            </p>
          ) : (
            <Button type="button" disabled={pending} onClick={() => void requestRefund()}>
              {pending ? "Requesting…" : "Request a full refund"}
            </Button>
          )}
          </section>
        </div>
      ) : null}
      {order && !delay ? (
        <div className="order-sheet-wrap">
          {testBanner ? (
            <p className="status-chip qa-test-band" role="status">
              {testBanner}
            </p>
          ) : null}
          <p className="mt-4">
            <Link href="/returns" className="tap-link underline underline-offset-4">
              Returns policy
            </Link>
          </p>
          <OrderCard facts={order}>
            <OrderFollowUp order={order} supportEmail={supportEmail} note={note} pending={pending} setNote={setNote} send={send} />
          </OrderCard>
        </div>
      ) : null}
    </>
  );
}

export function OrderFollowUp({
  order,
  supportEmail,
  note,
  pending,
  setNote,
  send,
}: {
  order: Receipt;
  supportEmail: string;
  note: string;
  pending: boolean;
  setNote: (value: string) => void;
  send: (action: "confirm" | "dispute") => void;
}) {
  const open = Boolean(order.deliveredAt && !order.buyerConfirmedAt && !order.buyerDisputeOpen);
  const damage = open && supportEmail && order.damageWindowEndsAt ? ORDER_DAMAGE_LINE.split("{SUPPORT_EMAIL}") : null;
  const [damageBefore, damageAfter] = damage ?? ["", ""];
  const damageDate = damageAfter.replace("{DATE}", new Date(order.damageWindowEndsAt ?? 0).toLocaleDateString());
  const tracked = Boolean(order.carrier && order.trackingNumber);
  const beforeShip = !order.trackingNumber && order.status !== "shipped" && !order.deliveredAt;
  const noteVisible = Boolean(order.deliveredAt) || (!tracked && !beforeShip);
  if (!noteVisible && !open) return null;
  return (
    <div className="space-y-3 text-base">
      {noteVisible ? (
        <OrderDeliveryNote
          carrier={order.carrier}
          trackingNumber={order.trackingNumber}
          status={order.status}
          deliveredAt={order.deliveredAt}
          buyerConfirmedAt={order.buyerConfirmedAt}
          buyerDisputeOpen={order.buyerDisputeOpen}
          supportEmail={supportEmail}
        />
      ) : null}
      {damage ? (
        <p className="text-muted-foreground">
          {damageBefore}
          <a className="tap-target" href={`mailto:${supportEmail}`}>
            {supportEmail}
          </a>
          {damageDate}
        </p>
      ) : null}
      {open && order.windowEndsAt ? (
        <p className="text-muted-foreground">
          Another problem with the delivery? Please tell us by {new Date(order.windowEndsAt).toLocaleDateString()} using the form below.
        </p>
      ) : null}
      {open ? (
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            void send("confirm");
          }}
        >
          <Button type="submit" className="product-pay" disabled={pending}>
            {pending ? "Saving…" : "I received this"}
          </Button>
          <label className="flex flex-col gap-1">
            Something wrong?
            <Textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} />
          </label>
          <Button type="button" variant="outline" className="product-pay" disabled={pending} onClick={() => void send("dispute")}>
            Dispute this delivery
          </Button>
        </form>
      ) : null}
    </div>
  );
}

export function BuyerOrder({ supportEmail }: { supportEmail: string }) {
  return (
    <Suspense fallback={<AisleHero kicker="Order" title="Your delivery" lede="Opening the order…" />}>
      <OrderBody supportEmail={supportEmail} />
    </Suspense>
  );
}
