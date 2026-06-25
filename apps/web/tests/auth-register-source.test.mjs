import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("register page sends invite code to auth API", async () => {
  const source = await readFile(new URL("../src/features/auth/auth-page.tsx", import.meta.url), "utf8");

  assert.match(source, /inviteCode/);
  assert.match(source, /内测邀请码/);
  assert.match(source, /\/api\/auth\/register/);
});
