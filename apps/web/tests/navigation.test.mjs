import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const expectedHrefs = [
  "/dashboard",
  "/ai-hub",
  "/product-research",
  "/monitor",
  "/content-factory",
  "/prompt-engine",
  "/feedback-lab",
  "/help",
  "/viral-analysis",
  "/rewrite",
  "/outfit-assistant",
  "/assets",
  "/batch-tasks",
  "/billing",
  "/analytics",
  "/settings",
];

test("navigation config exposes the MVP app routes in order", async () => {
  const raw = await readFile(new URL("../src/config/navigation.json", import.meta.url), "utf8");
  const items = JSON.parse(raw);

  assert.deepEqual(
    items.map((item) => item.href),
    expectedHrefs,
  );
  assert.equal(items.find((item) => item.href === "/ai-hub")?.label, "AI中枢");
  assert.equal(items.find((item) => item.href === "/product-research")?.label, "选品中心");
  assert.equal(items.find((item) => item.href === "/monitor")?.label, "抖音监控");
  assert.equal(items.find((item) => item.href === "/prompt-engine")?.label, "AI提示词");
  assert.equal(items.find((item) => item.href === "/help")?.label, "使用指南");
});

test("app shell groups navigation by workflow, assets, and account", async () => {
  const source = await readFile(new URL("../src/components/layout/app-shell.tsx", import.meta.url), "utf8");

  assert.match(source, /核心工作流/);
  assert.match(source, /资产与任务/);
  assert.match(source, /账号与运营/);
  assert.match(source, /\/ai-hub", "\/product-research", "\/monitor", "\/viral-analysis", "\/rewrite", "\/content-factory", "\/outfit-assistant", "\/prompt-engine/);
  assert.match(source, /\/analytics/);
  assert.match(source, /page_view/);
});
