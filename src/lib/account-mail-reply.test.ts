import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { COMPANY_EMAIL } from "./company";

process.env.DATABASE_PATH = join(mkdtempSync(join(tmpdir(), "xvaisle-account-mail-")), "accounts.sqlite");
process.env.SUPPORT_EMAIL = "support@example.test";

test("account mail carries Reply-To for the company inbox", async () => {
  const { signUp, requestPasswordReset, sendAccountVerification } = await import("./server/accounts");
  const { setMailDelivery, startMailCapture, stopMailCapture } = await import("./server/mail");
  setMailDelivery(async () => undefined);
  const created = signUp({ name: "Reset Buyer", email: "reset-buyer@example.com", password: "old-password" });
  assert.equal("error" in created, false);
  if ("error" in created) return;
  await sendAccountVerification(created.account.id);
  const captured = startMailCapture();
  const asked = await requestPasswordReset("reset-buyer@example.com");
  assert.equal(asked.ok, true);
  const resetMail = captured.find((message) => message.subject === "Reset your XV-AIsle password");
  assert.ok(resetMail);
  assert.equal(resetMail?.to, "reset-buyer@example.com");
  assert.equal(resetMail?.replyTo, COMPANY_EMAIL);
  stopMailCapture();
  setMailDelivery(null);
});
