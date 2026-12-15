"use client";

import { useCallback, useEffect, useState } from "react";
import { BotControls } from "@/components/desk-shell";
import { CopyButton, EmptyNote, Money, PageHeader, Tone } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useAccount } from "@/lib/account-store";
import { addBusinessDays, businessDayStamp } from "@/lib/business-days";
import { prettyDate, todayISO } from "@/lib/dates";
import { useDesk } from "@/lib/desk-store";
import { quoteReturnRefund } from "@/lib/anderson-refund";
import { ANDERSON_RETURN_BOX, ANDERSON_RETURN_LATE } from "@/lib/anderson-copy";
import { money, round2 } from "@/lib/money";
import { BLOCKED_TEST_ORDER_NUMBER, stockReviewNote, teakDestinationDeskNote } from "@/lib/order-flags";
import type { Order } from "@/lib/types";
import { isUnpaidStatus } from "@/lib/order-status";
import { cn } from "cn";

function safeMailto(email: string) {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  return `mailto:${encodeURIComponent(email)}`;
}

function CustomerMail({ email }: { email: string }) {
  const href = safeMailto(email);
  if (!href) return email;
  return (
    <a className="underline-offset-4 hover:underline" href={href}>
      {email}
    </a>
  );
}

const liveStatus: Record<string, string> = {
  pending: "Waiting for payment",
  expired: "Waiting for payment",
  paid: "Paid, payout waiting",
  queued: "Waiting on the supplier",
  accepted: "Supplier accepted",
  supplier_error: "Supplier did not accept",
  fulfilling: "Sending to the supplier",
  needs_placing: "Paid, place with supplier",
  ordered: "Ordered with supplier",
  sent_to_supplier: "Sent to brand",
  shipped: "Shipped",
  delivered: "Delivered",
  refunded: "Refunded",
  test: "Test order. Do not place.",
};

type DeskStoreOrder = {
  id: string;
  number: string;
  title?: string;
  status: string;
  supplierDetail: string | null;
  deliveredAt: number | null;
  payoutNote: string | null;
  riskApproved: boolean;
  supplierRef?: string | null;
  supplierPaidCents?: number | null;
  supplierOrderUrl?: string | null;
  fulfillmentFlag?: string | null;
  placingOverdue?: boolean;
  delayFlagged?: boolean;
  delayExpectedOn?: string | null;
  delayNoticeSentAt?: number | null;
  delayRefundRequestedAt?: number | null;
  delayRefundDueAt?: number | null;
  delayRefundedAt?: number | null;
  trackingStale?: boolean;
  carrier?: string | null;
  trackingNumber?: string | null;
  refundQuote?: {
    productId: string;
    itemCents: number;
    taxCents: number | null;
    anderson: boolean;
    deliveredAt: number;
    quotedAt: number;
    error?: string;
  } | null;
};

function safeHttps(value: string | null | undefined) {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return null;
    return url.toString();
  } catch {
    return null;
  }
}

function dollarsToCents(raw: string) {
  const trimmed = raw.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return null;
  const [whole, frac = ""] = trimmed.split(".");
  const cents = Number(whole) * 100 + Number((frac + "00").slice(0, 2));
  if (!Number.isInteger(cents) || cents > 10_000_000) return null;
  return cents;
}

export function showShipActions(status: string) {
  return !isUnpaidStatus(status);
}

function statusLabel(status: string) {
  return liveStatus[status] ?? status;
}

export function storeStatusLine(status: string, deliveredAt: number | null) {
  if (deliveredAt != null || status === "delivered") {
    if (deliveredAt == null) return "Delivered";
    const date = new Date(deliveredAt).toLocaleDateString("en-US", { month: "short", day: "numeric" });
    return `Delivered ${date}`;
  }
  return statusLabel(status);
}

function ShopperNotes() {
  const [notes, setNotes] = useState<{ id: string; name: string; email: string; message: string }[]>([]);
  useEffect(() => {
    fetch("/api/store/contact")
      .then((response) => (response.ok ? response.json() : { inquiries: [] }))
      .then((data: { inquiries: typeof notes }) => setNotes(data.inquiries ?? []))
      .catch(() => setNotes([]));
  }, []);
  if (notes.length === 0) return null;
  return (
    <section className="border-b px-4 py-3 sm:px-6">
      <h2 className="text-sm font-medium">Notes from shoppers</h2>
      <ul className="mt-2 divide-y">
        {notes.map((note) => (
          <li key={note.id} className="py-2 text-sm">
            <span className="font-medium">{note.name}</span>
            <span className="text-muted-foreground"> · {note.email}</span>
            <span className="mt-0.5 block text-muted-foreground">{note.message}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function holdAlertText(kind: "nearing" | "refund" | "reserve") {
  switch (kind) {
    case "refund":
      return "Past the 730-day hold. Refund this charge.";
    case "nearing":
      return "Inside the last 14 days of the hold. Refund it if it will not transfer in time.";
    case "reserve":
      return "Reserve is ready to release, but the Connect account is disabled.";
    default: {
      const _never: never = kind;
      return _never;
    }
  }
}

function StoreOrders({ payoutNotes = false, empty = false }: { payoutNotes?: boolean; empty?: boolean }) {
  const { account } = useAccount();
  const [orders, setOrders] = useState<DeskStoreOrder[]>([]);
  const [alerts, setAlerts] = useState<{ id: string; number: string; kind: "nearing" | "refund" | "reserve" }[]>([]);

  const load = useCallback(() => {
    fetch("/api/orders")
      .then((response) => (response.ok ? response.json() : { orders: [], alerts: [] }))
      .then((data: { orders: DeskStoreOrder[]; alerts?: typeof alerts }) => {
        setOrders(data.orders ?? []);
        setAlerts(data.alerts ?? []);
      })
      .catch(() => {
        setOrders([]);
        setAlerts([]);
      });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (orders.length === 0) {
    if (!empty) return null;
    return <p className="px-4 py-6 text-sm text-muted-foreground sm:px-6">No orders on this account yet.</p>;
  }
  const canAct = account?.role === "admin" && account.emailVerified;
  return (
    <section className="border-b px-4 py-3 sm:px-6">
      <h2 className="text-sm font-medium">From the store</h2>
      {account?.role === "admin" && alerts.length > 0 ? (
        <div className="mt-2 border bg-muted/40 px-3 py-2 text-sm">
          <p className="font-medium">Hold window</p>
          <ul className="mt-1 space-y-1 text-muted-foreground">
            {alerts.map((alert) => (
              <li key={alert.id}>
                {alert.number}: {holdAlertText(alert.kind)}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <ul className="mt-2 divide-y">
        {orders.map((order) => (
          <StoreOrderCard key={order.id} order={order} canAct={Boolean(canAct)} payoutNotes={payoutNotes} onDone={load} />
        ))}
      </ul>
    </section>
  );
}

export function RefundQuote({
  order,
  deliveryCost,
  onDeliveryCost,
  unassembled,
  originalBox,
  onUnassembled,
  onOriginalBox,
}: {
  order: DeskStoreOrder;
  deliveryCost: string;
  onDeliveryCost: (value: string) => void;
  unassembled: boolean;
  originalBox: boolean;
  onUnassembled: (value: boolean) => void;
  onOriginalBox: (value: boolean) => void;
}) {
  const quote = order.refundQuote;
  if (!quote) return null;
  const parsed = deliveryCost.trim() === "" ? 0 : Number(deliveryCost);
  const shippingCents = Number.isFinite(parsed) ? Math.round(parsed * 100) : 0;
  const quoted = quoteReturnRefund(
    [
      {
        productId: quote.productId,
        itemCents: quote.itemCents,
        taxCents: quote.taxCents ?? 0,
        anderson: quote.anderson,
        unassembled,
        originalBox,
        deliveredAt: quote.deliveredAt,
      },
    ],
    quote.quotedAt,
    shippingCents,
  );
  const taxLine = quote.taxCents == null ? "none recorded" : money(quote.taxCents / 100);
  if (!quote.anderson) {
    const plain = quoteReturnRefund(
      [
        {
          productId: quote.productId,
          itemCents: quote.itemCents,
          taxCents: quote.taxCents ?? 0,
          anderson: false,
          deliveredAt: quote.deliveredAt,
        },
      ],
      quote.quotedAt,
      0,
    );
    return (
      <div className="mt-2 text-muted-foreground">
        <p>Tax refunded {taxLine}</p>
        {"error" in plain ? (
          <p className="mt-1">{plain.error}</p>
        ) : (
          <p className="mt-1">
            Items {money(plain.itemCents / 100)}
            {" · "}
            Refund {money(plain.refundCents / 100)}
          </p>
        )}
      </div>
    );
  }
  const pastWindow = "error" in quoted && quoted.error === ANDERSON_RETURN_LATE;
  const conditionsOpen = !unassembled || !originalBox;
  return (
    <div className="mt-2 text-muted-foreground">
      <label className="block">
        Original delivery cost (enter per order)
        <input
          type="number"
          min={0}
          step="0.01"
          inputMode="decimal"
          value={deliveryCost}
          onChange={(event) => onDeliveryCost(event.target.value)}
          className="mt-1 h-8 w-full border bg-background px-2 text-sm text-foreground sm:w-40"
        />
      </label>
      <label className="mt-2 flex min-h-11 items-center gap-2">
        <input type="checkbox" checked={unassembled} onChange={(event) => onUnassembled(event.target.checked)} />
        Unassembled
      </label>
      <label className="flex min-h-11 items-center gap-2">
        <input type="checkbox" checked={originalBox} onChange={(event) => onOriginalBox(event.target.checked)} />
        In original box
      </label>
      <p className="mt-1">Tax refunded {taxLine}</p>
      {pastWindow ? (
        <p className="mt-1">{ANDERSON_RETURN_LATE}</p>
      ) : conditionsOpen ? (
        <p className="mt-1">{ANDERSON_RETURN_BOX}</p>
      ) : "error" in quoted ? (
        <p className="mt-1">{quoted.error}</p>
      ) : (
        <p className="mt-1">
          Items {money(quoted.itemCents / 100)}
          {" · "}
          Original delivery deducted {money(quoted.originalShippingCents / 100)}
          {" · "}
          Refund {money(quoted.refundCents / 100)}
        </p>
      )}
    </div>
  );
}

function StoreOrderCard({
  order,
  canAct,
  payoutNotes,
  onDone,
}: {
  order: DeskStoreOrder;
  canAct: boolean;
  payoutNotes: boolean;
  onDone: () => void;
}) {
  const blocked = order.number === BLOCKED_TEST_ORDER_NUMBER || order.status === "test";
  const review = stockReviewNote(order.fulfillmentFlag);
  const destination = teakDestinationDeskNote(order.fulfillmentFlag);
  const flagged = Boolean(review || destination || order.placingOverdue || order.delayFlagged || order.trackingStale);
  const [supplierRef, setSupplierRef] = useState(order.supplierRef ?? "");
  const [supplierPaid, setSupplierPaid] = useState("");
  const [carrier, setCarrier] = useState(order.carrier ?? "");
  const [tracking, setTracking] = useState(order.trackingNumber ?? "");
  const [expectedOn, setExpectedOn] = useState(() => businessDayStamp(addBusinessDays(Date.now(), 7)));
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [deliveryCost, setDeliveryCost] = useState("");
  const [unassembled, setUnassembled] = useState(false);
  const [originalBox, setOriginalBox] = useState(false);
  const supplierLink = safeHttps(order.supplierOrderUrl);

  async function post(path: string, body: unknown) {
    setPending(true);
    setError(null);
    const response = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = (await response.json().catch(() => null)) as { error?: string } | null;
    setPending(false);
    if (!response.ok) {
      setError(data?.error ?? "That order did not update.");
      return;
    }
    onDone();
  }

  return (
    <li className={cn("py-3 text-sm", flagged ? "border-late" : undefined)}>
      <span className="font-mono text-xs">{order.number}</span>
      <span className="ml-2 font-medium">{order.title}</span>
      <span className="mt-0.5 block text-muted-foreground">
        {storeStatusLine(order.status, order.deliveredAt)}
        {order.supplierDetail ? ` · ${order.supplierDetail}` : ""}
      </span>
      {canAct && review ? <span className="mt-1 block text-late">{review}</span> : null}
      {canAct && destination ? <span className="mt-1 block text-late">{destination}</span> : null}
      {order.placingOverdue ? <span className="mt-1 block text-late">Not placed for 24 hours</span> : null}
      {order.delayFlagged ? <span className="mt-1 block text-late">Past the promised ship date</span> : null}
      {order.trackingStale ? <span className="mt-1 block text-late">Tracking has not been updated in 3 days</span> : null}
      {order.delayRefundRequestedAt && !order.delayRefundedAt ? (
        <span className="mt-1 block text-late">
          Refund chosen
          {order.delayRefundDueAt ? `. Due by ${new Date(order.delayRefundDueAt).toLocaleDateString()}` : ""}
        </span>
      ) : null}
      {payoutNotes && order.payoutNote ? <span className="mt-0.5 block text-muted-foreground">{order.payoutNote}</span> : null}
      {order.refundQuote ? (
        <RefundQuote
          order={order}
          deliveryCost={deliveryCost}
          onDeliveryCost={setDeliveryCost}
          unassembled={unassembled}
          originalBox={originalBox}
          onUnassembled={setUnassembled}
          onOriginalBox={setOriginalBox}
        />
      ) : null}
      {blocked ? <span className="mt-1 block text-late">Test order. Do not place this with a supplier.</span> : null}
      {canAct && supplierLink && !blocked ? (
        <a className="mt-2 inline-block underline underline-offset-4" href={supplierLink} target="_blank" rel="noreferrer">
          Open supplier order
        </a>
      ) : null}
      {error ? <p className="mt-2 text-late">{error}</p> : null}
      {canAct && !blocked && order.status === "needs_placing" ? (
        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          <input
            value={supplierRef}
            onChange={(event) => setSupplierRef(event.target.value)}
            placeholder="Modalyst order number"
            aria-label="Supplier order number"
            className="h-8 w-full border bg-background px-2 text-sm sm:w-52"
          />
          <input
            value={supplierPaid}
            onChange={(event) => setSupplierPaid(event.target.value)}
            placeholder="Amount paid"
            aria-label="Amount paid to the supplier"
            inputMode="decimal"
            className="h-8 w-full border bg-background px-2 text-sm sm:w-36"
          />
          <Button
            type="button"
            size="sm"
            disabled={pending}
            onClick={() => {
              const supplierCostCents = dollarsToCents(supplierPaid);
              if (supplierCostCents == null) {
                setError("Enter the amount paid to the supplier.");
                return;
              }
              void post(`/api/orders/${order.id}/placed`, { supplierRef, supplierCostCents });
            }}
          >
            Mark ordered
          </Button>
        </div>
      ) : null}
      {canAct && !blocked && order.delayFlagged ? (
        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          <input
            type="date"
            value={expectedOn}
            onChange={(event) => setExpectedOn(event.target.value)}
            aria-label="New expected date"
            className="h-8 w-full border bg-background px-2 text-sm sm:w-44"
          />
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={pending}
            onClick={() => void post(`/api/orders/${order.id}/delay`, { expectedOn })}
          >
            {order.delayNoticeSentAt ? "Send delay notice again" : "Send delay notice"}
          </Button>
        </div>
      ) : null}
      {canAct && !blocked && showShipActions(order.status) ? (
        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          <input
            value={carrier}
            onChange={(event) => setCarrier(event.target.value)}
            placeholder="Carrier"
            aria-label="Carrier"
            className="h-8 w-full border bg-background px-2 text-sm sm:w-36"
          />
          <input
            value={tracking}
            onChange={(event) => setTracking(event.target.value)}
            placeholder="Tracking number"
            aria-label="Tracking number"
            className="h-8 w-full border bg-background px-2 text-sm sm:w-52"
          />
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={pending}
            onClick={() => void post(`/api/orders/${order.id}/ship`, { carrier, tracking })}
          >
            Save tracking
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={pending}
            onClick={() => void post(`/api/orders/${order.id}/deliver`, { carrier, tracking })}
          >
            Mark delivered
          </Button>
          {!order.riskApproved ? (
            <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => void post(`/api/orders/${order.id}/release`, {})}>
              Approve payout
            </Button>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

const filters = [
  { id: "open", label: "Open" },
  { id: "late", label: "Delays" },
  { id: "quality", label: "Quality" },
  { id: "all", label: "All" },
] as const;

export function OrdersView() {
  const { account } = useAccount();
  if (account && account.role !== "admin") return <MemberOrders />;
  return <HarborOrders />;
}

function MemberOrders() {
  return (
    <div>
      <PageHeader kicker="Account" title="Orders" lede="Orders placed on your account." />
      <StoreOrders empty />
    </div>
  );
}

function HarborOrders() {
  const { state, select, runPass } = useDesk();
  const [filter, setFilter] = useState<(typeof filters)[number]["id"]>("open");
  const today = todayISO();
  const rows = state.orders.filter((order) => {
    if (filter === "all") return true;
    if (filter === "late") return order.flag === "delay";
    if (filter === "quality") return order.flag === "quality";
    return order.status !== "delivered";
  });
  const selected = state.orders.find((order) => order.id === state.selected.order) ?? rows[0];

  return (
    <div className="flex flex-col lg:h-full">
      <PageHeader
        kicker="Harbor"
        title="Watch the order"
        lede="Tells you if an order is late or something arrived broken, and writes the reply. Saying yes here does not send it."
        actions={<BotControls id="orders" />}
      />
      <div
        className={
          state.orders.length === 0
            ? undefined
            : "grid min-h-0 flex-1 lg:grid-cols-[minmax(0,1.1fr)_minmax(300px,0.9fr)] lg:overflow-hidden"
        }
      >
        <div className="min-w-0 border-b lg:overflow-y-auto lg:border-r lg:border-b-0">
          <StoreOrders payoutNotes />
          <ShopperNotes />
          {state.orders.length === 0 ? (
            <EmptyNote
              title="No orders yet."
              body="Paid orders from xvaisle.com appear under From the store."
            />
          ) : (
          <>
          <div className="flex flex-wrap gap-1 px-4 py-3 sm:px-6">
            {filters.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={cn(
                  "rounded-md px-2 py-1 text-sm",
                  filter === item.id ? "bg-muted font-medium" : "text-muted-foreground hover:bg-muted",
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
          {rows.length === 0 ? (
            <EmptyNote
              title="Nothing in this filter."
              body="Open orders with a future ETA stay quiet. Harbor flags the ones that missed."
            />
          ) : (
            <>
              <ul className="divide-y border-y md:hidden">
                {rows.map((order) => {
                  const active = selected?.id === order.id;
                  const etaPast = order.status !== "delivered" && order.eta < today;
                  return (
                    <li key={order.id}>
                      <button
                        type="button"
                        onClick={() => select("order", order.id)}
                        className={cn(
                          "flex w-full flex-col items-start gap-1 px-4 py-3 text-left",
                          active ? "bg-muted/70" : "hover:bg-muted/40",
                        )}
                      >
                        <span className="font-mono text-xs">{order.number}</span>
                        <span className="text-sm font-medium">{order.productName}</span>
                        <span className="text-xs text-muted-foreground">
                          {order.customer} · ETA{" "}
                          <span className={etaPast ? "text-late" : undefined}>{prettyDate(order.eta)}</span>
                        </span>
                        <FlagLabel order={order} />
                      </button>
                    </li>
                  );
                })}
              </ul>
              <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[680px] text-left text-sm">
                <caption className="sr-only">Orders</caption>
                <thead className="text-xs text-muted-foreground">
                  <tr className="border-y">
                    <th className="px-4 py-2 font-medium sm:px-6">Order</th>
                    <th className="px-2 py-2 font-medium">Customer</th>
                    <th className="px-2 py-2 font-medium">ETA</th>
                    <th className="px-2 py-2 font-medium">Need by</th>
                    <th className="px-2 py-2 font-medium">Flag</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((order) => {
                    const active = selected?.id === order.id;
                    const etaPast = order.status !== "delivered" && order.eta < today;
                    return (
                      <tr key={order.id} className={cn("border-b", active ? "bg-muted/70" : "hover:bg-muted/40")}>
                        <td className="px-4 py-2.5 sm:px-6">
                          <button
                            type="button"
                            className="text-left"
                            onClick={() => select("order", order.id)}
                          >
                            <span className="font-mono text-xs">{order.number}</span>
                            <span className="mt-0.5 block font-medium">{order.productName}</span>
                          </button>
                        </td>
                        <td className="px-2 py-2.5">{order.customer}</td>
                        <td className="px-2 py-2.5">
                          <span className={etaPast ? "text-late" : undefined}>{prettyDate(order.eta)}</span>
                        </td>
                        <td className="px-2 py-2.5 text-muted-foreground">{prettyDate(order.needBy)}</td>
                        <td className="px-2 py-2.5">
                          <FlagLabel order={order} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            </>
          )}
          </>
          )}
        </div>
        {state.orders.length === 0 ? null : (
        <div className="min-w-0 lg:overflow-y-auto">
          {selected ? <OrderDossier order={selected} onCheck={() => runPass("orders")} /> : null}
        </div>
        )}
      </div>
    </div>
  );
}

function FlagLabel({ order }: { order: Order }) {
  if (order.flag === "delay") return <Tone tone="late">Late</Tone>;
  if (order.flag === "quality") return <Tone tone="late">Quality</Tone>;
  if (order.status === "delivered") return <Tone tone="ok">Delivered</Tone>;
  if (order.status === "processing") return <Tone tone="muted">Processing</Tone>;
  return <Tone tone="muted">In transit</Tone>;
}

function OrderDossier({ order, onCheck }: { order: Order; onCheck: () => void }) {
  const { updateReply, setReplyStatus } = useDesk();
  const today = todayISO();
  const total = round2(order.merchandise + order.shippingPaid);
  const etaPast = order.status !== "delivered" && order.eta < today && !order.flag;

  return (
    <article className="flex flex-col gap-5 px-4 py-5 sm:px-6">
      <div>
        <p className="font-mono text-xs text-muted-foreground">{order.number}</p>
        <h2 className="text-lg font-semibold tracking-tight">{order.productName}</h2>
        <p className="mt-1 text-sm">
          {order.customer} · <CustomerMail email={order.email} />
        </p>
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
        <dt className="text-muted-foreground">Placed</dt>
        <dd>{prettyDate(order.placedOn)}</dd>
        <dt className="text-muted-foreground">Carrier</dt>
        <dd>
          {order.carrier}
          <span className="mt-0.5 block font-mono text-xs">{order.tracking}</span>
        </dd>
        <dt className="text-muted-foreground">Total</dt>
        <dd>
          <Money value={total} />
          <span className="mt-0.5 block text-xs text-muted-foreground">
            {money(order.merchandise)} + {money(order.shippingPaid)} shipping
          </span>
        </dd>
        <dt className="text-muted-foreground">Qty</dt>
        <dd>{order.qty}</dd>
      </dl>

      {order.issue ? <p className="text-pretty text-sm">{order.issue}</p> : null}

      {etaPast ? (
        <div className="border border-border bg-muted/40 px-3 py-3 text-sm">
          <p>
            The ETA was {prettyDate(order.eta)} and this order is not flagged yet. The need-by date is{" "}
            {prettyDate(order.needBy)}.
          </p>
          <Button type="button" className="mt-3" size="sm" onClick={onCheck}>
            Flag and draft a reply
          </Button>
        </div>
      ) : null}

      {order.reply ? (
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-medium">Reply</h3>
            {order.reply.status === "approved" ? (
              <Tone tone="ok">Approved to send yourself</Tone>
            ) : (
              <Tone tone="warn">Draft</Tone>
            )}
          </div>
          <p className="mt-2 text-sm">{order.reply.subject}</p>
          <Textarea
            value={order.reply.body}
            onChange={(event) => updateReply(order.id, event.target.value)}
            rows={14}
            className="mt-2 text-sm leading-relaxed"
            aria-label="Reply draft"
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <CopyButton
              text={`Subject: ${order.reply.subject}\n\n${order.reply.body}`}
              label="Copy reply"
            />
            {order.reply.status === "draft" ? (
              <Button type="button" onClick={() => setReplyStatus(order.id, "approved")}>
                Approve reply
              </Button>
            ) : (
              <Button type="button" variant="outline" onClick={() => setReplyStatus(order.id, "draft")}>
                Return to draft
              </Button>
            )}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Editing the reply puts it back in draft. This desk does not email {order.customer}.
          </p>
        </div>
      ) : !etaPast ? (
        <p className="text-sm text-muted-foreground">
          No reply on this order. The monitor drafts one when it flags a delay or a quality issue.
        </p>
      ) : null}
    </article>
  );
}
