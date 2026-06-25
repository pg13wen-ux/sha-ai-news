import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("settings mock data covers tabs, account, team, preferences, and security", async () => {
  const raw = await readFile(new URL("../src/features/settings/settings-data.json", import.meta.url), "utf8");
  const data = JSON.parse(raw);

  assert.deepEqual(
    data.tabs.map((tab) => tab.label),
    ["账号设置", "团队设置", "AI偏好", "内容偏好", "安全设置"],
  );
  assert.equal(data.account.nickname, "带货运营Dora");
  assert.equal(data.account.currentPlan, "Pro");
  assert.deepEqual(
    data.team.members.map((member) => member.role),
    ["管理员", "运营", "内容编辑", "只读成员"],
  );
  assert.deepEqual(data.aiPreferences.models, ["GPT", "Claude", "Qwen"]);
  assert.deepEqual(data.contentPreferences.industries, ["女装", "男装", "美妆", "家居", "数码"]);
  assert.equal(data.security.loginPassword, "已设置");
  assert.equal(data.security.twoFactor, "未开启");
  assert.ok(data.security.apiKeys.every((apiKey) => apiKey.maskedKey.includes("****")));
  assert.ok(data.security.apiKeys.every((apiKey) => !apiKey.maskedKey.includes("sk-")));
});
