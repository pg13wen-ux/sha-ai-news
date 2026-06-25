import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("billing page supports mock and wechat native payment flow", async () => {
  const source = await readFile(new URL("../src/features/billing/billing-page.tsx", import.meta.url), "utf8");

  assert.match(source, /\/api\/plans/);
  assert.match(source, /\/api\/orders\/create/);
  assert.match(source, /\/api\/orders\/confirm/);
  assert.match(source, /\/api\/orders\/history/);
  assert.match(source, /\/api\/orders\/\$\{activePayment\.order\.id\}/);
  assert.match(source, /codeUrl/);
  assert.match(source, /QRCodeSVG/);
  assert.match(source, /PAYMENT_POLL_INTERVAL_MS = 3000/);
  assert.match(source, /PAYMENT_POLL_TIMEOUT_MS = 5 \* 60 \* 1000/);
  assert.match(source, /window\.setInterval/);
  assert.match(source, /window\.clearInterval/);
  assert.match(source, /支付超时，请重新下单或手动刷新/);
  assert.match(source, /微信 Native 扫码/);
  assert.match(source, /我已支付，刷新状态/);
  assert.match(source, /模拟支付成功/);
  assert.match(source, /trial 免费 10 次/);
});
