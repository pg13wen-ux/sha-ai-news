import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("analytics page reads current user event summary", async () => {
  const pageSource = await readFile(new URL("../src/features/analytics/analytics-page.tsx", import.meta.url), "utf8");
  const apiClientSource = await readFile(new URL("../src/lib/api-client.ts", import.meta.url), "utf8");
  const routeSource = await readFile(new URL("../src/app/(app)/analytics/page.tsx", import.meta.url), "utf8");

  assert.match(pageSource, /\/api\/analytics\/summary/);
  assert.match(pageSource, /totalEventsLast7Days/);
  assert.match(pageSource, /generationCounts/);
  assert.match(pageSource, /assetSaveCount/);
  assert.match(pageSource, /orderPaidCount/);
  assert.match(routeSource, /AnalyticsPage/);
  assert.match(apiClientSource, /\/api\/analytics\/event/);
  assert.match(apiClientSource, /content_generate/);
  assert.match(apiClientSource, /order_create/);
  assert.match(apiClientSource, /asset_save/);
});
