import { sweepPaidOrderMail } from "./paid-order-mail";
import { sweepShopperMailRetries } from "./order-mail-retry";

let mailSweepActive = false;

/** Paid-order mail and shopper mail retries. Overlapping runs are skipped. */
export async function sweepMailRetries(now = Date.now()) {
  if (mailSweepActive) return { skipped: true as const };
  mailSweepActive = true;
  try {
    try {
      await sweepPaidOrderMail(now);
    } catch (error) {
      console.error("Paid order mail sweep did not finish.", error);
    }
    try {
      await sweepShopperMailRetries(now);
    } catch (error) {
      console.error("Shopper mail retry sweep did not finish.", error);
    }
    return { skipped: false as const };
  } finally {
    mailSweepActive = false;
  }
}

/** Start mail retries without waiting. Errors stay off the startup path. */
export function startMailSweepsBackground() {
  void sweepMailRetries().catch((error: unknown) => {
    console.error("Mail retry sweep did not finish.", error);
  });
}

export function mailSweepIsActive() {
  return mailSweepActive;
}
