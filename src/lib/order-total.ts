/** What Stripe charged: item subtotal (unit × qty, stored as amount_cents) plus tax_cents plus rush_cents. */
export function orderChargeCents(
  amountCents: number,
  taxCents: number | null | undefined,
  rushCents: number | null | undefined = 0,
) {
  const tax = taxCents ?? 0;
  const rush = rushCents ?? 0;
  if (!Number.isFinite(amountCents)) return 0;
  const taxPart = Number.isFinite(tax) && tax > 0 ? tax : 0;
  const rushPart = Number.isFinite(rush) && rush > 0 ? rush : 0;
  return amountCents + taxPart + rushPart;
}
