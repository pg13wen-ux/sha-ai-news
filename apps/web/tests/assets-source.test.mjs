import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("assets page uses real asset API and no longer depends on mock data", async () => {
  const source = await readFile(new URL("../src/features/assets/assets-page.tsx", import.meta.url), "utf8");

  assert.match(source, /\/api\/assets/);
  assert.match(source, /AssetRecord/);
  assert.match(source, /暂无素材/);
  assert.match(source, /copyToClipboard/);
  assert.match(source, /deleteAsset/);
  assert.match(source, /ReadableAssetDetail/);
  assert.match(source, /formatReadableAssetText/);
  assert.match(source, /查看原始数据/);
  assert.match(source, /AI作图提示词/);
  assert.match(source, /批量任务摘要/);
  assert.doesNotMatch(source, /assets-data\.json/);
});

test("AI pages and batch tasks can save results to assets", async () => {
  const files = [
    "../src/features/content-factory/content-factory-page.tsx",
    "../src/features/rewrite/rewrite-page.tsx",
    "../src/features/viral-analysis/viral-analysis-page.tsx",
    "../src/features/outfit-assistant/outfit-assistant-page.tsx",
    "../src/features/prompt-engine/prompt-engine-page.tsx",
    "../src/features/product-research/product-research-page.tsx",
    "../src/features/batch-tasks/batch-tasks-page.tsx",
  ];

  for (const file of files) {
    const source = await readFile(new URL(file, import.meta.url), "utf8");
    assert.match(source, /createAsset/);
    assert.match(source, /已保存到素材库|已保存到素材库。/);
  }
});
