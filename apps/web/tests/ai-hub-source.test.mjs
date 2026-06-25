import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("ai hub page plans operations and links to execution pages", async () => {
  const source = await readFile(new URL("../src/features/ai-hub/ai-hub-page.tsx", import.meta.url), "utf8");

  assert.match(source, /AI运营中枢/);
  assert.match(source, /生成运营方案/);
  assert.match(source, /\/api\/ai-hub\/plan/);
  assert.match(source, /\/api\/ai-hub\/history/);
  assert.match(source, /推荐操作/);
  assert.match(source, /下一步执行清单/);
  assert.match(source, /targetPage/);
});
