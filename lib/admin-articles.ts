import {
  AiStatus,
  ArticleStatus,
  FetchStatus,
  Prisma
} from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type AdminArticleListItem = Prisma.ArticleGetPayload<{
  include: {
    category: true;
  };
}>;

export type AdminArticleDetail = Prisma.ArticleGetPayload<{
  include: {
    category: true;
    articleTags: {
      include: {
        tag: true;
      };
    };
  };
}>;

export type AdminArticleFilters = {
  query?: string;
  status?: ArticleStatus;
};

export const articleStatusOptions = Object.values(ArticleStatus);
export const fetchStatusOptions = Object.values(FetchStatus);
export const aiStatusOptions = Object.values(AiStatus);

export const articleStatusLabels: Record<ArticleStatus, string> = {
  FETCHED: "已抓取",
  AI_PROCESSING: "AI处理中",
  PENDING_REVIEW: "待审核",
  PUBLISHED: "已发布",
  DELETED: "已删除"
};

export const fetchStatusLabels: Record<FetchStatus, string> = {
  PENDING: "待处理",
  SUCCESS: "成功",
  FAILED: "失败",
  TIMEOUT: "超时",
  PARSE_FAILED: "解析失败",
  DUPLICATE: "疑似重复",
  CONTENT_TOO_SHORT: "内容过短"
};

export const aiStatusLabels: Record<AiStatus, string> = {
  PENDING: "待处理",
  PROCESSING: "处理中",
  SUCCESS: "成功",
  FAILED: "失败",
  FALLBACK_USED: "已使用兜底"
};

export function parseArticleStatus(status?: string) {
  if (!status) {
    return undefined;
  }

  return articleStatusOptions.includes(status as ArticleStatus)
    ? (status as ArticleStatus)
    : undefined;
}

export async function getAdminArticles(
  filters: AdminArticleFilters = {},
  take = 50
): Promise<AdminArticleListItem[]> {
  try {
    const where: Prisma.ArticleWhereInput = {
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.query
        ? {
            OR: [
              { title: { contains: filters.query, mode: "insensitive" } },
              { summary: { contains: filters.query, mode: "insensitive" } },
              { content: { contains: filters.query, mode: "insensitive" } }
            ]
          }
        : {})
    };

    return await prisma.article.findMany({
      where,
      include: {
        category: true
      },
      orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }],
      take
    });
  } catch (error) {
    console.error("Failed to load admin articles", error);
    return [];
  }
}

export async function getAdminArticleById(
  id: number
): Promise<AdminArticleDetail | null> {
  try {
    return await prisma.article.findUnique({
      where: { id },
      include: {
        category: true,
        articleTags: {
          include: {
            tag: true
          },
          orderBy: {
            tag: {
              name: "asc"
            }
          }
        }
      }
    });
  } catch (error) {
    console.error("Failed to load admin article", error);
    return null;
  }
}

export async function getAdminCategories() {
  try {
    return await prisma.category.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }]
    });
  } catch (error) {
    console.error("Failed to load admin categories", error);
    return [];
  }
}
