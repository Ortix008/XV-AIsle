import type { Metadata } from "next";
import { VENDOR_ORDER_LINK_INVALID, vendorOrderLinkErrorMessage } from "@/lib/vendor-order-link";
import { viewVendorOrderLink } from "@/lib/server/vendor-order-link";

export const metadata: Metadata = {
  title: "Order",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

function tokenFrom(value: string | string[] | undefined) {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export default async function VendorOrderPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[]; error?: string | string[] }>;
}) {
  const params = await searchParams;
  const token = tokenFrom(params.token);
  const errorMessage = vendorOrderLinkErrorMessage(tokenFrom(params.error) || undefined);
  const view = token ? viewVendorOrderLink(token) : null;
  const team = view?.audience === "team";
  return (
    <main className="mx-auto flex min-h-full w-full max-w-lg flex-col gap-6 px-4 py-8 text-foreground">
      <h1 className="font-heading text-2xl">Order</h1>
      {errorMessage && view ? <p>{errorMessage}</p> : null}
      {!view ? (
        <p>{VENDOR_ORDER_LINK_INVALID}</p>
      ) : (
        <>
          <dl className="grid gap-3 text-sm">
            <div>
              <dt className="text-muted-foreground">Order number</dt>
              <dd>{view.orderNumber}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Order date</dt>
              <dd>{view.orderDate}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Vendor</dt>
              <dd>{view.vendorName}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Ship by</dt>
              <dd>{view.shipBy}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Rush</dt>
              <dd>{view.rush ? "yes" : "no"}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Ship to</dt>
              <dd>
                {view.shipToName}
                {view.shipTo ? `, ${view.shipTo}` : ""}
              </dd>
            </div>
          </dl>
          <ul className="grid gap-3 text-sm">
            {view.lines.map((line) => (
              <li key={`${line.sku}-${line.title}`} className="rounded-lg border border-border bg-card p-3">
                <p>{line.title}</p>
                <p className="text-muted-foreground">SKU {line.sku}</p>
                <p>Quantity {line.qty}</p>
                {line.personalization ? <p>Personalization: {line.personalization}</p> : null}
              </li>
            ))}
          </ul>
          {view.rush ? (
            <p>
              {team
                ? "This shopper chose rush. Corrections go through the store desk."
                : "This shopper chose rush. Reply to the email about rush timing."}
            </p>
          ) : null}
          {view.confirmed ? <p>This order is confirmed.</p> : null}
          {view.canConfirm && !view.confirmed ? (
            <form method="post" action="/api/vendor/order" className="grid gap-3">
              <input type="hidden" name="token" value={token} />
              <input type="hidden" name="action" value="confirm" />
              <button
                type="submit"
                className="inline-flex h-10 items-center justify-center rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground"
              >
                Confirm order
              </button>
            </form>
          ) : null}
          {view.shipped ? (
            <p>
              {team
                ? "Tracking is saved. Corrections go through the store desk."
                : "Tracking is saved. Reply to the email for corrections."}
            </p>
          ) : null}
          {view.canTrack ? (
            <form method="post" action="/api/vendor/order" className="grid gap-3">
              <input type="hidden" name="token" value={token} />
              <input type="hidden" name="action" value="track" />
              <label className="grid gap-1 text-sm">
                Carrier
                <input
                  name="carrier"
                  required
                  minLength={2}
                  maxLength={40}
                  className="h-10 rounded-md border border-input bg-background px-3"
                />
              </label>
              <label className="grid gap-1 text-sm">
                Tracking number
                <input
                  name="tracking"
                  required
                  minLength={4}
                  maxLength={50}
                  className="h-10 rounded-md border border-input bg-background px-3"
                />
              </label>
              <button
                type="submit"
                className="inline-flex h-10 items-center justify-center rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground"
              >
                Save tracking
              </button>
            </form>
          ) : null}
        </>
      )}
    </main>
  );
}
