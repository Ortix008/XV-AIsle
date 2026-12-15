/** Checkout that has not been paid. `expired` is an abandoned session, still unpaid. */
export const UNPAID_ORDER_STATUSES = ["pending", "expired"] as const;

export function isUnpaidStatus(status: string | null | undefined) {
  return status === "pending" || status === "expired";
}

/** SQL `IN` list for order rows. Ledger `pending` is a different table. */
export function unpaidOrderStatusSql() {
  return UNPAID_ORDER_STATUSES.map((status) => `'${status}'`).join(", ");
}
