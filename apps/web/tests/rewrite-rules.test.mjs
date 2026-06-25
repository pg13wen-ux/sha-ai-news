import assert from "node:assert/strict";
import test from "node:test";

import { shouldShowRewriteFashionOptions } from "../src/features/rewrite/rewrite-rules.mjs";

test("rewrite fashion options only show for men and women clothing target categories", () => {
  assert.equal(shouldShowRewriteFashionOptions("女装"), true);
  assert.equal(shouldShowRewriteFashionOptions("男装"), true);
  assert.equal(shouldShowRewriteFashionOptions("美妆"), false);
  assert.equal(shouldShowRewriteFashionOptions("数码"), false);
  assert.equal(shouldShowRewriteFashionOptions(""), false);
});
