import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("outfit assistant mock data covers parameters, plans, fit advice, and history", async () => {
  const raw = await readFile(
    new URL("../src/features/outfit-assistant/outfit-assistant-data.json", import.meta.url),
    "utf8",
  );
  const data = JSON.parse(raw);

  assert.deepEqual(data.categories, ["女装", "男装", "鞋包配饰"]);
  assert.deepEqual(data.genders, ["女", "男", "不限"]);
  assert.deepEqual(data.modes, ["单品搭配", "一衣多穿", "整套 Lookbook", "图文带货方案", "短视频试穿脚本"]);
  assert.equal(data.plans.length, 3);
  assert.equal(data.history.length, 6);
  assert.ok(data.fitAdvice.silhouette);
  assert.ok(data.fitAdvice.length);
  assert.ok(data.fitAdvice.color);
  assert.ok(data.fitAdvice.warning);
});
