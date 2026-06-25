import assert from "node:assert/strict";
import test from "node:test";

import { filterTasks, sortTasks } from "../src/features/batch-tasks/batch-tasks-filter.mjs";

const sampleTasks = [
  { name: "A", status: "处理中", createdAt: "2026-05-22 10:00", progress: 40 },
  { name: "B", status: "已完成", createdAt: "2026-05-22 11:00", progress: 100 },
  { name: "C", status: "失败", createdAt: "2026-05-21 09:00", progress: 20 },
  { name: "D", status: "排队中", createdAt: "2026-05-22 12:00", progress: 0 },
];

test("filterTasks groups active, completed, failed, and all tasks", () => {
  assert.deepEqual(filterTasks(sampleTasks, "全部").map((task) => task.name), ["A", "B", "C", "D"]);
  assert.deepEqual(filterTasks(sampleTasks, "进行中").map((task) => task.name), ["A", "D"]);
  assert.deepEqual(filterTasks(sampleTasks, "已完成").map((task) => task.name), ["B"]);
  assert.deepEqual(filterTasks(sampleTasks, "失败").map((task) => task.name), ["C"]);
});

test("sortTasks supports newest, oldest, and highest progress", () => {
  assert.deepEqual(sortTasks(sampleTasks, "最新").map((task) => task.name), ["D", "B", "A", "C"]);
  assert.deepEqual(sortTasks(sampleTasks, "最早").map((task) => task.name), ["C", "A", "B", "D"]);
  assert.deepEqual(sortTasks(sampleTasks, "进度最高").map((task) => task.name), ["B", "A", "C", "D"]);
});
