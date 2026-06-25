import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("assets mock data covers overview, tabs, folders, and asset list", async () => {
  const raw = await readFile(new URL("../src/features/assets/assets-data.json", import.meta.url), "utf8");
  const data = JSON.parse(raw);

  assert.deepEqual(data.tabs, ["全部", "商品素材", "图文文案", "视频脚本", "搭配方案", "爆款结构"]);
  assert.deepEqual(data.folders.map((folder) => folder.name), ["女装爆款", "男装 Clean Fit", "图文模板", "视频脚本", "高转化 CTA"]);
  assert.deepEqual(data.overview.map((item) => item.label), ["商品素材", "图文文案", "视频脚本", "搭配方案", "爆款结构"]);
  assert.equal(data.assets.length, 15);
  assert.ok(data.assets.every((asset) => asset.fullContent && asset.reuseAdvice && asset.bestUse));
});
