import assert from "node:assert/strict";
import test from "node:test";

import { shouldShowFashionOptions } from "../src/features/content-factory/content-factory-rules.mjs";

test("fashion options only show for men and women clothing categories", () => {
  assert.equal(shouldShowFashionOptions("女装"), true);
  assert.equal(shouldShowFashionOptions("男装"), true);
  assert.equal(shouldShowFashionOptions("美妆"), false);
  assert.equal(shouldShowFashionOptions("家居"), false);
  assert.equal(shouldShowFashionOptions(""), false);
});
