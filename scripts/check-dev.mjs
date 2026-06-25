import { spawnSync } from "node:child_process";

const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";

const generatePayload = {
  productName: "女装高腰阔腿裤",
  category: "女装",
  sellingPoints: "高腰显腿长，垂感好，通勤日常都能穿",
  targetAudience: "小个子女生、通勤上班族",
  contentType: "article",
  template: "痛点种草",
  tone: "种草",
  ctaStrength: "中",
  count: 1,
};

async function checkJsonEndpoint(label, url, options) {
  try {
    const response = await fetch(url, options);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const body = await response.json();
    console.log(`✓ ${label}: ${url}`);
    return body;
  } catch (error) {
    console.error(`✗ ${label}: ${url}`);
    console.error(`  ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
    return null;
  }
}

async function main() {
  console.log(`Using API base URL: ${apiBaseUrl}`);

  await checkJsonEndpoint("API health", `${apiBaseUrl}/health`);
  const generation = await checkJsonEndpoint("Content generation", `${apiBaseUrl}/api/content/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(generatePayload),
  });

  if (generation) {
    const itemCount = Array.isArray(generation.generatedItems) ? generation.generatedItems.length : 0;
    if (itemCount < 1) {
      console.error("✗ Content generation returned no generatedItems");
      process.exitCode = 1;
    } else {
      console.log(`✓ Content generation returned ${itemCount} item(s), mode=${generation.mode}`);
    }
  }

  console.log("Running frontend build...");
  const build = spawnSync("corepack pnpm --filter @douhuo-ai/web build", {
    shell: true,
    stdio: "inherit",
  });

  if (build.status !== 0) {
    process.exitCode = build.status || 1;
    return;
  }

  if (!process.exitCode) {
    console.log("✓ Frontend build completed");
  }
}

await main();
