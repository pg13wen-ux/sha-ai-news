import assert from "node:assert/strict";
import test from "node:test";

import {
  shouldShowFashionAnalysis,
  shouldShowImageTextAnalysis,
  shouldShowVideoAnalysis,
} from "../src/features/viral-analysis/viral-analysis-rules.mjs";

test("viral analysis sections match the selected case type", () => {
  assert.equal(shouldShowVideoAnalysis("短视频"), true);
  assert.equal(shouldShowVideoAnalysis("服饰试穿"), true);
  assert.equal(shouldShowVideoAnalysis("商品测评"), true);
  assert.equal(shouldShowVideoAnalysis("图文"), false);

  assert.equal(shouldShowImageTextAnalysis("图文"), true);
  assert.equal(shouldShowImageTextAnalysis("短视频"), false);

  assert.equal(shouldShowFashionAnalysis("服饰试穿"), true);
  assert.equal(shouldShowFashionAnalysis("女装"), false);
});
