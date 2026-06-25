import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("product research page uses AI APIs, mock hot list, and history", async () => {
  const source = await readFile(new URL("../src/features/product-research/product-research-page.tsx", import.meta.url), "utf8");

  assert.match(source, /AI选品建议/);
  assert.match(source, /爆品榜/);
  assert.match(source, /竞品链接分析/);
  assert.match(source, /\/api\/product-research\/recommend/);
  assert.match(source, /\/api\/product-research\/analyze/);
  assert.match(source, /\/api\/product-research\/history/);
  assert.match(source, /高腰阔腿裤/);
  assert.match(source, /控油粉底液/);
});
