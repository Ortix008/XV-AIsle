import { ORDER_DELIVERED_HELP, ORDER_DELIVERED_NO_TRACKING, ORDER_TRACKING_PENDING } from "@/lib/anderson-copy";

export function OrderDeliveryNote({
  carrier,
  trackingNumber,
  status,
  deliveredAt,
  buyerConfirmedAt,
  buyerDisputeOpen,
  supportEmail,
}: {
  carrier: string | null;
  trackingNumber: string | null;
  status: string;
  deliveredAt: number | null;
  buyerConfirmedAt: number | null;
  buyerDisputeOpen: boolean;
  supportEmail: string;
}) {
  const tracked = carrier && trackingNumber ? `${carrier} · ${trackingNumber}` : null;
  const deliveredWithoutTracking = Boolean(deliveredAt) && !tracked;
  const beforeShip = !trackingNumber && status !== "shipped" && !deliveredAt;
  const tail = `${buyerConfirmedAt ? " You confirmed it." : ""}${buyerDisputeOpen ? " A dispute is open." : ""}`;
  if (tracked) {
    if (!deliveredAt) return null;
    return (
      <p className="text-muted-foreground">
        Delivered.
        {tail}
      </p>
    );
  }
  if (beforeShip) return null;
  if (deliveredWithoutTracking) {
    const [before, after] = ORDER_DELIVERED_HELP.split("{SUPPORT_EMAIL}");
    return (
      <>
        <p className="text-muted-foreground">
          {ORDER_DELIVERED_NO_TRACKING}
          {tail}
        </p>
        {supportEmail ? (
          <p className="text-muted-foreground">
            {before}
            <a className="tap-target" href={`mailto:${supportEmail}`}>
              {supportEmail}
            </a>
            {after}
          </p>
        ) : null}
      </>
    );
  }
  return (
    <p className="text-muted-foreground">
      {ORDER_TRACKING_PENDING}
      {tail}
    </p>
  );
}
