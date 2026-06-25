import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("products mock data contains the MVP catalog mix", async () => {
  const raw = await readFile(new URL("../src/features/products/products-data.json", import.meta.url), "utf8");
  const products = JSON.parse(raw);

  assert.equal(products.length, 12);
  assert.equal(products.filter((product) => product.category === "女装").length, 4);
  assert.equal(products.filter((product) => product.category === "男装").length, 4);
  assert.equal(products.filter((product) => !["女装", "男装"].includes(product.category)).length, 4);

  for (const product of products) {
    assert.ok(product.name);
    assert.ok(product.reason);
    assert.ok(product.creatorType);
    assert.ok(product.riskNote);
    assert.ok(Array.isArray(product.sellingPoints));
    assert.ok(Array.isArray(product.angles));
    assert.ok(Array.isArray(product.styleTags));
  }
});
