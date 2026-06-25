import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("batch tasks page uses real API and supports task operations", async () => {
  const source = await readFile(new URL("../src/features/batch-tasks/batch-tasks-page.tsx", import.meta.url), "utf8");

  assert.match(source, /\/api\/batch-tasks/);
  assert.match(source, /taskTypeOptions/);
  assert.match(source, /content-factory/);
  assert.match(source, /prompt-engine/);
  assert.match(source, /requestedCount/);
  assert.match(source, /copyToClipboard/);
  assert.match(source, /responseType: "blob"/);
  assert.match(source, /\/api\/batch-tasks\/\$\{task\.id\}\/export/);
  assert.match(source, /导出 TXT/);
  assert.match(source, /导出 CSV/);
  assert.match(source, /window\.URL\.createObjectURL/);
  assert.match(source, /window\.setInterval/);
  assert.match(source, /window\.clearInterval/);
  assert.match(source, /复制全部结果/);
  assert.match(source, /删除任务/);
  assert.doesNotMatch(source, /batch-tasks-data\.json/);
});
