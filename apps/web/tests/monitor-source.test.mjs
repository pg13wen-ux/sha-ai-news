import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("monitor dashboard consumes aggregate monitoring APIs", async () => {
  const pageSource = await readFile(new URL("../src/features/monitor/monitor-page.tsx", import.meta.url), "utf8");
  const routeSource = await readFile(new URL("../src/app/(app)/monitor/page.tsx", import.meta.url), "utf8");

  assert.match(pageSource, /\/api\/monitor\/dashboard/);
  assert.match(pageSource, /\/api\/monitor\/targets\/.*\/crawl-now/);
  assert.match(pageSource, /监控目标/);
  assert.match(pageSource, /今日采集/);
  assert.match(pageSource, /爆款排行/);
  assert.match(pageSource, /达人排行/);
  assert.match(pageSource, /最近更新/);
  assert.match(routeSource, /MonitorPage/);
});

test("monitor target management uses CRUD APIs", async () => {
  const pageSource = await readFile(new URL("../src/features/monitor/monitor-targets-page.tsx", import.meta.url), "utf8");
  const routeSource = await readFile(new URL("../src/app/(app)/monitor/targets/page.tsx", import.meta.url), "utf8");

  assert.match(pageSource, /\/api\/monitor\/targets/);
  assert.match(pageSource, /apiClient\.post/);
  assert.match(pageSource, /apiClient\.patch/);
  assert.match(pageSource, /apiClient\.delete/);
  assert.match(pageSource, /添加监控目标/);
  assert.match(routeSource, /MonitorTargetsPage/);
});

test("local development can proxy monitor APIs to FastAPI", async () => {
  const configSource = await readFile(new URL("../next.config.mjs", import.meta.url), "utf8");

  assert.match(configSource, /API_PROXY_TARGET/);
  assert.match(configSource, /\/api\/:path\*/);
  assert.match(configSource, /rewrites/);
});
