import assert from "node:assert/strict";
import test from "node:test";

import { filterAssets, sortAssets } from "../src/features/assets/assets-filter.mjs";

const sampleAssets = [
  {
    title: "女装阔腿裤图文模板",
    type: "图文文案",
    industry: "女装",
    source: "内容工厂",
    tags: ["小个子"],
    updatedAt: "2026-05-22 10:00",
    usageCount: 12,
    summary: "显高图文结构",
  },
  {
    title: "男装 Clean Fit 脚本",
    type: "视频脚本",
    industry: "男装",
    source: "AI仿写",
    tags: ["Clean Fit"],
    updatedAt: "2026-05-22 11:00",
    usageCount: 24,
    summary: "前后对比脚本",
  },
  {
    title: "收纳盒商品素材",
    type: "商品素材",
    industry: "家居",
    source: "手动上传",
    tags: ["家居收纳"],
    updatedAt: "2026-05-21 09:00",
    usageCount: 4,
    summary: "商品卖点",
  },
];

test("filterAssets applies tab, keyword, industry, and source filters", () => {
  const results = filterAssets(sampleAssets, {
    tab: "视频脚本",
    keyword: "Clean",
    industry: "男装",
    source: "AI仿写",
  });

  assert.deepEqual(results.map((asset) => asset.title), ["男装 Clean Fit 脚本"]);
});

test("sortAssets supports newest, oldest, and most used", () => {
  assert.deepEqual(sortAssets(sampleAssets, "最新").map((asset) => asset.title), [
    "男装 Clean Fit 脚本",
    "女装阔腿裤图文模板",
    "收纳盒商品素材",
  ]);
  assert.deepEqual(sortAssets(sampleAssets, "最早").map((asset) => asset.title), [
    "收纳盒商品素材",
    "女装阔腿裤图文模板",
    "男装 Clean Fit 脚本",
  ]);
  assert.deepEqual(sortAssets(sampleAssets, "使用次数最多").map((asset) => asset.title), [
    "男装 Clean Fit 脚本",
    "女装阔腿裤图文模板",
    "收纳盒商品素材",
  ]);
});
