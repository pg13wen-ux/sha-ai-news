import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("content factory mock data covers templates and history", async () => {
  const raw = await readFile(
    new URL("../src/features/content-factory/content-factory-data.json", import.meta.url),
    "utf8",
  );
  const data = JSON.parse(raw);

  assert.deepEqual(data.imageTextTemplates, ["抖音图文", "种草推荐", "对比测评", "高转化成交", "情绪种草"]);
  assert.deepEqual(data.videoTemplates, ["15秒快转化", "30秒测评", "试穿展示", "开箱种草", "前后对比"]);
  assert.equal(data.history.length, 6);
  assert.ok(data.mockResults.imageText.coverTitle);
  assert.ok(data.mockResults.video.hook);
});
