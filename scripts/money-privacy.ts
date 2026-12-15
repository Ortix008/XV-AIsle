/** Cost figures the buyer-facing payloads must not reveal. */
export const PRIVATE_MONEY_WORDS = ["wholesale_cost", "wholesaleCost", "supplierCostCents", "supplier_cost_cents", "8642", "7351"] as const;

const ISO_8601 = /\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?)?/g;
/** Unix seconds are 10 digits and Unix milliseconds are 13 through year 2286. */
const EPOCH = /\b\d{10,13}\b/g;
/** Same amounts written as dollars, which the digit scan does not see through a decimal point. */
const PRIVATE_MONEY_AMOUNTS = ["73.51", "86.42"];

/** Drop clock values so a timestamp that happens to contain a cost's digits is not a leak. */
export function textForPrivateScan(text: string): string {
  return text.replace(ISO_8601, " ").replace(EPOCH, " ");
}

/** The first forbidden cost still present after timestamps are removed, if any. */
export function privateMoneyLeak(text: string): string | null {
  const scanned = textForPrivateScan(text);
  for (const word of PRIVATE_MONEY_WORDS) {
    if (scanned.includes(word)) return word;
  }
  for (const amount of PRIVATE_MONEY_AMOUNTS) {
    if (scanned.includes(amount)) return amount;
  }
  return null;
}
