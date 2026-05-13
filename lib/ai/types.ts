import type { AiStatus } from "@prisma/client";

export type ArticleDraftInput = {
  title: string;
  content: string;
  sourceName: string;
  sourceCategoryHint: string;
  originalUrl: string;
};

export type ArticleDraft = {
  title: string;
  slug: string;
  summary: string;
  content: string;
  categoryName: string;
  tags: Array<{
    name: string;
    slug: string;
  }>;
  isImportant: boolean;
  isFeatured: boolean;
  importanceReason: string | null;
  commercialValue: string | null;
  confidence: number;
  aiStatus: AiStatus;
};

export type ArticleDraftProvider = {
  name: string;
  generateArticleDraft(input: ArticleDraftInput): Promise<ArticleDraft>;
};
