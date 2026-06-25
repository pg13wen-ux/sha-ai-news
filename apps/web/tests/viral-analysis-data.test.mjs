import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("viral analysis mock data covers case types, templates, and history", async () => {
  const raw = await readFile(
    new URL("../src/features/viral-analysis/viral-analysis-data.json", import.meta.url),
    "utf8",
  );
  const data = JSON.parse(raw);

  assert.deepEqual(data.caseTypes, ["短视频", "图文", "服饰试穿", "商品测评"]);
  assert.deepEqual(
    data.reusableTemplates.map((template) => template.title),
    ["强痛点开场模板", "前后对比模板", "高转化 CTA 模板"],
  );
  assert.equal(data.history.length, 6);
  assert.ok(data.mockResults.video.timeline.length >= 4);
  assert.ok(data.mockResults.imageText.pageStructure.length >= 5);
  assert.ok(data.mockResults.fashion.tryOnComparison);
});
