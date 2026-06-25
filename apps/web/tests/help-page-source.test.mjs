import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("help page covers beta usage guide sections", async () => {
  const source = await readFile(new URL("../src/features/help/help-page.tsx", import.meta.url), "utf8");

  assert.match(source, /产品|内容工厂|AI仿写|爆款拆解|搭配助手|AI提示词/);
  assert.match(source, /图文带货/);
  assert.match(source, /视频带货/);
  assert.match(source, /服饰带货/);
  assert.match(source, /每个新用户免费 10 次/);
  assert.match(source, /mock 支付/);
  assert.match(source, /去内容工厂/);
  assert.match(source, /去自测反馈/);
});
