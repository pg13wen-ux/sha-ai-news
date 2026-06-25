import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("clipboard utility provides native and textarea fallback copy paths", () => {
  const source = readFileSync(new URL("../src/lib/clipboard.ts", import.meta.url), "utf8");

  assert.match(source, /navigator\.clipboard/);
  assert.match(source, /createElement\("textarea"\)/);
  assert.match(source, /execCommand\("copy"\)/);
});

test("action feedback exposes shared copy and upcoming feature messages", () => {
  const source = readFileSync(new URL("../src/lib/action-feedback.ts", import.meta.url), "utf8");

  assert.match(source, /已复制/);
  assert.match(source, /复制失败，请手动复制/);
  assert.match(source, /该功能即将开放/);
});
