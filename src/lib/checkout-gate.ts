import { shopperCheckoutRefused as committedRefused } from "./shop-buying";

/** Call site for the closed-checkout flag. Tests replace `refused` without editing shop-buying.ts. */
export const checkoutGate = {
  refused: (): boolean => committedRefused(),
};
