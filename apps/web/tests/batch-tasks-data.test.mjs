import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("batch tasks mock data covers overview, task creation options, and task list", async () => {
  const raw = await readFile(
    new URL("../src/features/batch-tasks/batch-tasks-data.json", import.meta.url),
    "utf8",
  );
  const data = JSON.parse(raw);

  assert.deepEqual(
    data.overview.map((item) => item.label),
    ["今日任务数", "进行中", "已完成", "失败", "剩余批量额度"],
  );
  assert.deepEqual(data.taskTypes, ["图文批量生成", "视频脚本批量生成", "AI仿写批量生成", "搭配方案批量生成"]);
  assert.deepEqual(data.inputSources, ["选择商品", "导入商品列表（mock）", "从选品中心导入（mock）", "从素材库导入（mock）"]);
  assert.equal(data.tasks.length, 10);
  assert.ok(data.tasks.some((task) => task.status === "失败" && task.error));
});
