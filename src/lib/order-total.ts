/** What Stripe charged: item subtotal (unit × qty, stored as amount_cents) plus tax_cents. */
export function orderChargeCents(amountCents: number, taxCents: number | null | undefined) {
  const tax = taxCents ?? 0;
  if (!Number.isFinite(amountCents)) return 0;
  if (!Number.isFinite(tax) || tax <= 0) return amountCents;
  return amountCents + tax;
}
