import { ArticleStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type ArticleListItem = Prisma.ArticleGetPayload<{
  include: {
    category: true;
    articleTags: {
      include: {
        tag: true;
      };
    };
  };
}>;

export type ArticleDetail = ArticleListItem;

export type ArticleFilters = {
  query?: string;
  category?: string;
  tag?: string;
};

const publishedWhere = {
  status: ArticleStatus.PUBLISHED,
  deletedAt: null
} satisfies Prisma.ArticleWhereInput;

const articleInclude = {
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
} satisfies Prisma.ArticleInclude;

const articleOrder = [
  { publishedAt: "desc" },
  { createdAt: "desc" }
] satisfies Prisma.ArticleOrderByWithRelationInput[];

export async function getPublishedArticles(
  filters: ArticleFilters = {},
  take = 24
): Promise<ArticleListItem[]> {
  try {
    const where: Prisma.ArticleWhereInput = {
      ...publishedWhere,
      ...(filters.query
        ? {
            OR: [
              { title: { contains: filters.query, mode: "insensitive" } },
              { summary: { contains: filters.query, mode: "insensitive" } },
              { content: { contains: filters.query, mode: "insensitive" } }
            ]
          }
        : {}),
      ...(filters.category
        ? {
            category: {
              slug: filters.category
            }
          }
        : {}),
      ...(filters.tag
        ? {
            articleTags: {
              some: {
                tag: {
                  slug: filters.tag
                }
              }
            }
          }
        : {})
    };

    return await prisma.article.findMany({
      where,
      include: articleInclude,
      orderBy: articleOrder,
      take
    });
  } catch (error) {
    console.error("Failed to load published articles", error);
    return [];
  }
}

export async function getFeaturedArticles(take = 4): Promise<ArticleListItem[]> {
  try {
    return await prisma.article.findMany({
      where: {
        ...publishedWhere,
        OR: [{ isFeatured: true }, { isImportant: true }]
      },
      include: articleInclude,
      orderBy: [
        { isFeatured: "desc" },
        { isImportant: "desc" },
        ...articleOrder
      ],
      take
    });
  } catch (error) {
    console.error("Failed to load featured articles", error);
    return [];
  }
}

export async function getArticleById(id: number): Promise<ArticleDetail | null> {
  try {
    return await prisma.article.findFirst({
      where: {
        ...publishedWhere,
        id
      },
      include: articleInclude
    });
  } catch (error) {
    console.error("Failed to load article detail", error);
    return null;
  }
}

export async function getCategories() {
  try {
    return await prisma.category.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }]
    });
  } catch (error) {
    console.error("Failed to load categories", error);
    return [];
  }
}

export async function getTags() {
  try {
    return await prisma.tag.findMany({
      where: {
        articleTags: {
          some: {
            article: publishedWhere
          }
        }
      },
      orderBy: { name: "asc" },
      take: 50
    });
  } catch (error) {
    console.error("Failed to load tags", error);
    return [];
  }
}

export function parseArticleParam(param: string): number | null {
  const [idPart] = param.split("-");
  const id = Number.parseInt(idPart, 10);
  return Number.isFinite(id) && id > 0 ? id : null;
}

export function articleHref(article: Pick<ArticleListItem, "id" | "slug">) {
  return `/articles/${article.id}-${article.slug}`;
}

export function formatDate(date: Date | null) {
  if (!date) {
    return "未设置发布时间";
  }

  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(date);
}
