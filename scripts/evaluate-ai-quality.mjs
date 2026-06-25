import { mkdir, writeFile } from "node:fs/promises";

const apiBaseUrl = process.env.API_BASE_URL || process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";
const inviteCode = process.env.INVITE_CODE || "TEST2026";
const email = process.env.EVAL_EMAIL || `quality-eval-${Date.now()}@douhuo.local`;
const password = process.env.EVAL_PASSWORD || "QualityEval2026!";
const name = process.env.EVAL_NAME || "AI质量评测账号";
const reportPath = "docs/AI_QUALITY_REPORT.md";

const samples = [
  {
    module: "AI中枢",
    endpoint: "/api/ai-hub/plan",
    product: "小个子高腰阔腿裤",
    payload: {
      goal: "我想做小个子女装带货，今天主推高腰阔腿裤，帮我规划从选品到内容发布",
      category: "女装",
      targetAudience: "小个子女生、梨形身材女生",
      budgetRange: "79-159",
      preferredContentType: "图文",
    },
  },
  {
    module: "选品中心",
    endpoint: "/api/product-research/recommend",
    product: "梨形身材显瘦连衣裙",
    payload: {
      category: "女装",
      shopPositioning: "梨形身材友好、通勤日常女装",
      targetAudience: "22-32 岁上班族女生",
      priceRange: "129-299",
    },
  },
  {
    module: "选品中心-竞品分析",
    endpoint: "/api/product-research/analyze",
    product: "厨房收纳盒",
    payload: {
      source:
        "厨房收纳盒，透明可视，适合小户型厨房。可放调料包、保鲜袋、一次性手套，抽屉式拿取，想做抖音图文带货。",
    },
  },
  {
    module: "内容工厂",
    endpoint: "/api/content/generate",
    product: "控油粉底液",
    payload: {
      productName: "控油粉底液",
      category: "美妆",
      sellingPoints: "妆面清爽、适合通勤、减少油光观感",
      targetAudience: "油皮女生、上班族、夏天容易脱妆的人",
      contentType: "article",
      template: "抖音图文",
      tone: "种草",
      ctaStrength: "中",
      count: 1,
    },
  },
  {
    module: "AI仿写",
    endpoint: "/api/rewrite/generate",
    product: "Clean Fit 白衬衫",
    payload: {
      originalTitle: "普通衬衫怎么穿出干净感",
      originalStructure: "开头指出男生穿衬衫容易显油腻，再拆版型、颜色、搭配裤子，最后提醒看尺码和细节。",
      targetProduct: "Clean Fit 白衬衫",
      targetCategory: "男装",
      targetAudience: "上班族男生、想穿得干净利落的人",
      rewriteMode: "保留结构，替换商品和场景",
      contentType: "video",
      rewriteStrength: "中",
      style: "Clean Fit",
      scene: "通勤上班",
      persona: "男装穿搭博主",
    },
  },
  {
    module: "爆款拆解",
    endpoint: "/api/viral-analysis/analyze",
    product: "Cityboy 工装裤",
    payload: {
      sourceType: "video",
      sourceText:
        "开头说男生裤子别只买黑色，接着展示工装裤搭白T、衬衫和夹克，强调宽松但不邋遢，最后提醒看裤长和鞋子搭配。",
      sourceUrl: "",
      category: "男装",
      targetUseCase: "拆解成 Cityboy 工装裤短视频和图文带货结构",
    },
  },
  {
    module: "搭配助手",
    endpoint: "/api/outfit/generate",
    product: "Cityboy 工装裤",
    payload: {
      productName: "Cityboy 工装裤",
      category: "男装",
      sellingPoints: "裤型宽松但不拖沓，适合日常和通勤，口袋设计有层次",
      price: "159",
      gender: "男",
      heightRange: "170-180",
      bodyType: "普通身材、腿型不直",
      style: "Cityboy",
      scene: "周末出门、轻通勤",
      generationMode: "短视频带货",
    },
  },
  {
    module: "AI提示词",
    endpoint: "/api/prompts/generate",
    product: "小个子高腰阔腿裤",
    payload: {
      mode: "generate",
      category: "女装",
      productName: "小个子高腰阔腿裤",
      sellingPoints: "高腰线、遮胯、面料有垂感、通勤日常都能穿",
      targetAudience: "小个子女生、梨形身材女生",
      visualStyle: "干净通勤、真实试穿",
      scene: "办公室走廊、通勤路上",
      imageDescription: "",
      referenceText: "",
      outputCount: 1,
    },
  },
];

async function requestJson(path, options = {}) {
  const response = await fetch(`${apiBaseUrl}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  const text = await response.text();
  let body = {};
  try {
    body = text ? JSON.parse(text) : {};
  } catch {
    body = { raw: text };
  }
  if (!response.ok) {
    throw new Error(`${path} HTTP ${response.status}: ${JSON.stringify(body)}`);
  }
  return body;
}

async function getToken() {
  try {
    const registerBody = await requestJson("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ email, password, name, inviteCode }),
    });
    return registerBody.access_token;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!message.includes("409")) {
      throw error;
    }
    const loginBody = await requestJson("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    return loginBody.access_token;
  }
}

function summarizeOutput(body) {
  const candidates = [
    body.summary,
    body.productDirection,
    body.contentPlan,
    body.generatedItems?.[0]?.title,
    body.generatedItems?.[0]?.coverTitle,
    body.generatedItems?.[0]?.hook,
    body.generatedItems?.[0]?.voiceover,
    body.analysis?.reusableDirection,
    body.analysis?.hookAnalysis,
    body.outfits?.[0]?.title,
    body.outfits?.[0]?.outfitReason,
    body.prompts?.[0]?.imagePrompt,
    body.recommendations?.[0]?.recommendationReason,
    body.analysis?.contentPlaybook?.join("；"),
  ];
  const match = candidates.find((value) => typeof value === "string" && value.trim());
  if (match) {
    return match.replace(/\s+/g, " ").slice(0, 260);
  }
  return JSON.stringify(body).replace(/\s+/g, " ").slice(0, 260);
}

function formatInput(payload) {
  return JSON.stringify(payload, null, 2)
    .replace(/\|/g, "\\|")
    .slice(0, 900);
}

function formatOutput(body) {
  return JSON.stringify(body, null, 2).slice(0, 3000);
}

function buildReport(results) {
  const now = new Date().toLocaleString("zh-CN", { hour12: false });
  const rows = results
    .map((result) => {
      const status = result.ok ? `${result.mode || "-"} / ${result.provider || "-"}` : "失败";
      const summary = (result.summary || result.error || "").replace(/\n/g, " ").replace(/\|/g, "\\|");
      return `| ${result.module} | ${result.product} | ${status} | ${summary} | 待人工判断 | 待人工判断 | 待人工判断 | 待人工判断 | 待评分 | 待填写 |`;
    })
    .join("\n");

  const details = results
    .map((result, index) => {
      const output = result.ok ? formatOutput(result.body) : result.error;
      return `### ${index + 1}. ${result.module} - ${result.product}

**接口**：\`${result.endpoint}\`

**输入**

\`\`\`json
${formatInput(result.payload)}
\`\`\`

**输出原文截取**

\`\`\`json
${output}
\`\`\`

**人工检查记录**

- 是否像抖音：待人工判断
- 是否太AI：待人工判断
- 是否有空话：待人工判断
- 是否有违规风险：待人工判断
- 评分 1-10：待评分
- 改进建议：待填写
`;
    })
    .join("\n");

  return `# AI 输出质量抽样评测报告

生成时间：${now}

API：${apiBaseUrl}

评测账号：${email}

说明：本报告由 \`scripts/evaluate-ai-quality.mjs\` 调用本地真实接口生成。脚本不做自动 AI 打分，表格中的判断项保留给人工复核。

## 汇总表

| 模块 | 样例 | 接口结果 | 输出摘要 | 是否像抖音 | 是否太AI | 是否有空话 | 是否有违规风险 | 评分 1-10 | 改进建议 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
${rows}

## 原始输出抽样

${details}

## 需要人工重点检查

- 开头是否像真实抖音博主，而不是通用营销文案。
- 是否出现“提升转化率”“精准触达用户”“打造爆款内容”等空话。
- 服饰内容是否写到了身材、版型、场景、材质观感和搭配细节。
- 美妆内容是否避免医疗功效、绝对承诺和夸大前后对比。
- 爆款拆解是否真的拆出 Hook、情绪点、人群痛点、转化节点和不可照搬风险。
- AI提示词是否是中文主描述 + 英文关键词补充，分页结构是否中文。
`;
}

async function main() {
  console.log(`Using API base URL: ${apiBaseUrl}`);
  await requestJson("/health");

  const token = await getToken();
  const headers = { Authorization: `Bearer ${token}` };
  const results = [];

  for (const sample of samples) {
    process.stdout.write(`Evaluating ${sample.module} - ${sample.product} ... `);
    try {
      const body = await requestJson(sample.endpoint, {
        method: "POST",
        headers,
        body: JSON.stringify(sample.payload),
      });
      results.push({
        ...sample,
        ok: true,
        body,
        mode: body.mode,
        provider: body.provider || body.usage?.provider,
        summary: summarizeOutput(body),
      });
      console.log("ok");
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      results.push({ ...sample, ok: false, error: message });
      console.log("failed");
      console.log(`  ${message}`);
    }
  }

  await mkdir("docs", { recursive: true });
  await writeFile(reportPath, buildReport(results), "utf8");
  console.log(`Report written: ${reportPath}`);

  if (results.some((result) => !result.ok)) {
    process.exitCode = 1;
  }
}

await main();
