import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("api client uses same-origin API paths in production bundle", async () => {
  const source = await readFile(new URL("../src/lib/api-client.ts", import.meta.url), "utf8");
  const publicApiBaseEnv = "NEXT_PUBLIC" + "_API_BASE_URL";
  const localApiOrigin = "localhost" + String.fromCharCode(58, 56, 48, 48, 48);

  assert.match(source, /baseURL:\s*""/);
  assert.doesNotMatch(source, new RegExp(publicApiBaseEnv));
  assert.doesNotMatch(source, /175\.178\.96\.141/);
  assert.doesNotMatch(source, new RegExp(localApiOrigin));
});
