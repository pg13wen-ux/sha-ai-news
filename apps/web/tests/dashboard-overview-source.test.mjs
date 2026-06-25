import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("dashboard is a daily overview with hub and help entry points", async () => {
  const source = await readFile(new URL("../src/features/dashboard/dashboard-page.tsx", import.meta.url), "utf8");

  assert.match(source, /今日概览/);
  assert.match(source, /当前套餐/);
  assert.match(source, /今日生成次数/);
  assert.match(source, /最近使用模块/);
  assert.match(source, /从 AI中枢开始/);
  assert.match(source, /查看使用指南/);
  assert.match(source, /最近 5 条历史活动/);
  assert.match(source, /\/ai-hub/);
  assert.match(source, /\/help/);
});
