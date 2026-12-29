import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { test } from "node:test";

test("disk prevention scripts pass the stubbed checks", () => {
  const script = join(process.cwd(), "scripts/check-disk-prevention.sh");
  const result = spawnSync("sh", [script], { encoding: "utf8" });
  assert.equal(result.status, 0, result.stdout + result.stderr);
});
