import assert from "node:assert/strict";
import test from "node:test";

import { filterProducts, sortProducts } from "../src/features/products/products-filter.mjs";

const sampleProducts = [
  {
    name: "女装高腰阔腿裤",
    category: "女装",
    price: 89,
    commissionRate: 28,
    heatScore: 96,
    contentFormats: ["图文", "短视频"],
    styleTags: ["小个子", "通勤"],
  },
  {
    name: "男装 Clean Fit 衬衫",
    category: "男装",
    price: 129,
    commissionRate: 24,
    heatScore: 91,
    contentFormats: ["短视频"],
    styleTags: ["Clean Fit", "极简"],
  },
  {
    name: "家居收纳盒",
    category: "家居",
    price: 39,
    commissionRate: 20,
    heatScore: 78,
    contentFormats: ["图文"],
    styleTags: ["家居收纳"],
  },
];

test("filterProducts applies category, format, price, commission, and style filters", () => {
  const results = filterProducts(sampleProducts, {
    category: "男装",
    contentFormat: "短视频",
    priceRange: "100-200",
    commission: "20%+",
    styleTag: "Clean Fit",
  });

  assert.deepEqual(
    results.map((product) => product.name),
    ["男装 Clean Fit 衬衫"],
  );
});

test("sortProducts supports heat, commission, and ascending price", () => {
  assert.deepEqual(
    sortProducts(sampleProducts, "heat").map((product) => product.name),
    ["女装高腰阔腿裤", "男装 Clean Fit 衬衫", "家居收纳盒"],
  );
  assert.deepEqual(
    sortProducts(sampleProducts, "commission").map((product) => product.name),
    ["女装高腰阔腿裤", "男装 Clean Fit 衬衫", "家居收纳盒"],
  );
  assert.deepEqual(
    sortProducts(sampleProducts, "price-asc").map((product) => product.name),
    ["家居收纳盒", "女装高腰阔腿裤", "男装 Clean Fit 衬衫"],
  );
});
