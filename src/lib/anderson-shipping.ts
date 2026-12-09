/** The 12 visible Anderson SKUs. Shipping is included, so a refund does not deduct delivery. */
export const SHIPPING_INCLUDED_SKUS = new Set([
  "KC-033",
  "CT-4320",
  "TVL-059",
  "WDH-047",
  "SPA-5050",
  "SPA-6161",
  "LS-024",
  "SPA-3120",
  "TB-020MS",
  "DS-3026",
  "TBF-5080R",
  "PL-001",
]);

export function shippingIncludedSku(productId: string | undefined) {
  return productId != null && SHIPPING_INCLUDED_SKUS.has(productId);
}
