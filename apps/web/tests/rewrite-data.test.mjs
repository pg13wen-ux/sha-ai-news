import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("rewrite mock data covers modes, history, and result formats", async () => {
  const raw = await readFile(new URL("../src/features/rewrite/rewrite-data.json", import.meta.url), "utf8");
  const data = JSON.parse(raw);

  assert.deepEqual(data.rewriteModes, ["保留结构，替换商品", "保留卖点，换表达", "换行业迁移", "服饰专项仿写"]);
  assert.deepEqual(data.rewriteStrengths.map((item) => item.label), ["轻度", "中度", "重度"]);
  assert.equal(data.history.length, 6);
  assert.ok(data.mockResults.imageText.coverTitle);
  assert.ok(data.mockResults.video.hook);
  assert.ok(data.complianceReminder.includes("结构迁移"));
});
