import { AiStatus } from "@prisma/client";
import { shortHash } from "@/lib/crawler/text";
import { tagSlug } from "@/lib/tags";
import type { ArticleDraft, ArticleDraftInput, ArticleDraftProvider } from "@/lib/ai/types";

type GeminiDraftJson = {
  title?: string;
  summary?: string;
  categoryName?: string;
  tags?: string[];
  isImportant?: boolean;
  importanceReason?: string | null;
  commercialValue?: string | null;
  confidence?: number;
};

const allowedCategories = [
  "AI行业新闻",
  "AI工具",
  "AI电商",
  "AI直播带货",
  "AI短视频带货",
  "跨境电商",
  "平台规则",
  "案例分析"
];

function geminiModel() {
  return process.env.GEMINI_MODEL || "gemini-2.0-flash";
}

function cleanJsonText(text: string) {
  return text
    .trim()
    .replace(/^```(?:json)?/i, "")
    .replace(/```$/i, "")
    .trim();
}

function clampConfidence(value: unknown) {
  if (typeof value !== "number" || Number.isNaN(value)) {
    return 0.78;
  }

  return Math.max(0, Math.min(1, value));
}

function normalizeGeminiDraft(input: ArticleDraftInput, json: GeminiDraftJson): ArticleDraft {
  const title = (json.title || input.title).trim().slice(0, 120);
  const categoryName = allowedCategories.includes(json.categoryName || "")
    ? json.categoryName || input.sourceCategoryHint
    : input.sourceCategoryHint || "AI行业新闻";
  const tags = Array.from(
    new Set((json.tags || []).map((tag) => tag.trim()).filter(Boolean))
  ).slice(0, 6);

  if (!tags.includes(categoryName)) {
    tags.push(categoryName);
  }

  const isImportant = Boolean(json.isImportant);

  return {
    title,
    slug: shortHash(title),
    summary: (json.summary || input.content.slice(0, 220)).trim().slice(0, 360),
    content: input.content,
    categoryName,
    tags: tags.map((name) => ({ name, slug: tagSlug(name) })),
    isImportant,
    isFeatured: isImportant,
    importanceReason: json.importanceReason || null,
    commercialValue: json.commercialValue || null,
    confidence: clampConfidence(json.confidence),
    aiStatus: AiStatus.SUCCESS
  };
}

function buildPrompt(input: ArticleDraftInput) {
  const clippedContent = input.content.slice(0, 8000);

  return `你是一个面向中文读者的 AI 商业化与 AI 带货资讯编辑。

请基于下面的公开信息，生成适合中文用户阅读的资讯草稿元数据。重点不是逐字翻译，而是提炼实操商业价值，尤其关注 AI 工具、电商、直播带货、短视频带货、跨境电商、平台规则和案例启发。

只能输出严格 JSON，不要输出 Markdown，不要解释。

JSON 字段：
{
  "title": "中文标题，短而清楚，不夸张",
  "summary": "中文摘要，120-220字，包含商业化/运营启发",
  "categoryName": "只能从：AI行业新闻、AI工具、AI电商、AI直播带货、AI短视频带货、跨境电商、平台规则、案例分析 中选择一个",
  "tags": ["2-6个中文标签"],
  "isImportant": true,
  "importanceReason": "一句话说明为什么重要，不重要则为null",
  "commercialValue": "一句简短的实操商业价值分析，说明卖家/运营/品牌方可怎么参考",
  "confidence": 0.0
}

来源：${input.sourceName}
来源分类提示：${input.sourceCategoryHint}
原始标题：${input.title}
原文链接：${input.originalUrl}
正文：
${clippedContent}`;
}

export const geminiProvider: ArticleDraftProvider = {
  name: "gemini",
  async generateArticleDraft(input) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("Missing GEMINI_API_KEY");
    }

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel()}:generateContent`;
    const response = await fetch(`${endpoint}?key=${encodeURIComponent(apiKey)}`, {
      method: "POST",
      headers: {
        "content-type": "application/json"
      },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [{ text: buildPrompt(input) }]
          }
        ],
        generationConfig: {
          temperature: 0.3,
          responseMimeType: "application/json"
        }
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Gemini request failed: ${response.status} ${errorText.slice(0, 300)}`);
    }

    const payload = (await response.json()) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{ text?: string }>;
        };
      }>;
    };
    const text = payload.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!text) {
      throw new Error("Gemini returned empty text");
    }

    const json = JSON.parse(cleanJsonText(text)) as GeminiDraftJson;
    return normalizeGeminiDraft(input, json);
  }
};
