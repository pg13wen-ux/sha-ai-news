import { AiStatus } from "@prisma/client";
import { makeExcerpt, shortHash } from "@/lib/crawler/text";
import { tagSlug } from "@/lib/tags";
import type { ArticleDraft, ArticleDraftInput, ArticleDraftProvider } from "@/lib/ai/types";

const categoryKeywords: Array<{ category: string; keywords: string[] }> = [
  {
    category: "平台规则",
    keywords: ["policy", "rule", "seller", "amazon", "shopify", "meta", "tiktok", "platform"]
  },
  {
    category: "AI短视频带货",
    keywords: ["video", "short", "tiktok", "reels", "creator", "social"]
  },
  {
    category: "AI直播带货",
    keywords: ["live", "livestream", "直播"]
  },
  {
    category: "跨境电商",
    keywords: ["cross-border", "marketplace", "amazon", "global", "seller"]
  },
  {
    category: "AI工具",
    keywords: ["tool", "model", "agent", "app", "product", "assistant"]
  },
  {
    category: "AI电商",
    keywords: ["commerce", "ecommerce", "retail", "shop", "store"]
  },
  {
    category: "案例分析",
    keywords: ["case", "growth", "strategy", "analysis"]
  }
];

function inferCategory(input: ArticleDraftInput) {
  const haystack = `${input.title} ${input.content}`.toLowerCase();
  const matched = categoryKeywords.find((item) =>
    item.keywords.some((keyword) => haystack.includes(keyword.toLowerCase()))
  );

  return matched?.category || input.sourceCategoryHint || "AI行业新闻";
}

function inferTags(input: ArticleDraftInput) {
  const haystack = `${input.title} ${input.content}`.toLowerCase();
  const tags = new Set<string>();

  for (const [tag, keywords] of Object.entries({
    AI工具: ["tool", "model", "agent", "assistant"],
    AI商业化: ["business", "revenue", "commerce", "monetization"],
    AI带货: ["commerce", "seller", "shop", "retail", "tiktok"],
    平台规则: ["policy", "rule", "seller"],
    跨境电商: ["amazon", "shopify", "marketplace", "global"],
    短视频: ["video", "tiktok", "reels", "creator"]
  })) {
    if (keywords.some((keyword) => haystack.includes(keyword))) {
      tags.add(tag);
    }
  }

  tags.add(input.sourceCategoryHint);
  return Array.from(tags).slice(0, 5);
}

function inferImportant(input: ArticleDraftInput) {
  const haystack = `${input.title} ${input.content}`.toLowerCase();
  const importantKeywords = [
    "launch",
    "release",
    "policy",
    "rule",
    "seller",
    "commerce",
    "tiktok shop",
    "amazon",
    "shopify",
    "openai",
    "anthropic"
  ];

  return importantKeywords.some((keyword) => haystack.includes(keyword));
}

export function generateRuleBasedDraft(input: ArticleDraftInput): ArticleDraft {
  const summary = makeExcerpt(input.content || input.title, 260);
  const categoryName = inferCategory(input);
  const tags = inferTags(input);
  const isImportant = inferImportant(input);

  return {
    title: input.title,
    slug: shortHash(input.title),
    summary,
    content: input.content,
    categoryName,
    tags: tags.map((name) => ({ name, slug: tagSlug(name) })),
    isImportant,
    isFeatured: isImportant,
    importanceReason: isImportant
      ? "规则兜底判断：标题或正文包含平台、商业化、工具发布等重要关键词。"
      : null,
    commercialValue: isImportant
      ? "可作为选题、工具评估或平台规则跟进线索，建议结合业务场景进一步判断。"
      : "可作为行业动态观察线索，暂未识别出明确的短期操作动作。",
    confidence: isImportant ? 0.72 : 0.58,
    aiStatus: AiStatus.FALLBACK_USED
  };
}

export const ruleBasedProvider: ArticleDraftProvider = {
  name: "rule-based",
  async generateArticleDraft(input) {
    return generateRuleBasedDraft(input);
  }
};
