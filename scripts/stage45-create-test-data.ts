import { config as loadEnv } from "dotenv";
import { AiStatus, ArticleStatus, FetchStatus, PrismaClient } from "@prisma/client";

loadEnv({ path: ".env" });
loadEnv({ path: ".env.local", override: true });

const prisma = new PrismaClient();

const testArticles = [
  {
    title: "阶段4.5测试：AI工具提升带货脚本效率",
    slug: "stage45-ai-tools",
    summary: "这是一篇用于端到端验证的已发布测试文章，覆盖 AI 工具和带货脚本场景。",
    content:
      "这是一篇阶段4.5端到端验证文章。内容用于确认前台首页、文章列表、搜索、分类筛选、标签筛选和详情页均从真实 PostgreSQL 数据库读取。文章状态为已发布，未软删除，因此应当出现在前台。",
    categorySlug: "ai-tools",
    tags: ["AI工具", "AI带货"],
    originalUrl: "https://example.com/stage45-ai-tools",
    isFeatured: true,
    isImportant: true,
    status: ArticleStatus.PUBLISHED
  },
  {
    title: "阶段4.5测试：TikTok Shop规则更新提醒",
    slug: "stage45-platform-rules",
    summary: "这是一篇用于端到端验证的已发布测试文章，覆盖平台规则和跨境电商场景。",
    content:
      "这是一篇阶段4.5端到端验证文章。内容用于确认关键词搜索 TikTok、平台规则分类筛选和标签筛选可以读取真实数据库文章。文章状态为已发布，未软删除，因此应当出现在前台。",
    categorySlug: "platform-rules",
    tags: ["平台规则", "TikTok Shop"],
    originalUrl: "https://example.com/stage45-platform-rules",
    isFeatured: false,
    isImportant: true,
    status: ArticleStatus.PUBLISHED
  },
  {
    title: "阶段4.5测试：待审核案例不会出现在前台",
    slug: "stage45-pending-case",
    summary: "这是一篇用于端到端验证的待审核测试文章，前台不应展示。",
    content:
      "这是一篇阶段4.5端到端验证文章。它的状态为待审核，不应出现在首页、文章列表、搜索、分类或标签结果中。",
    categorySlug: "case-studies",
    tags: ["案例分析", "待审核测试"],
    originalUrl: "https://example.com/stage45-pending-case",
    isFeatured: false,
    isImportant: false,
    status: ArticleStatus.PENDING_REVIEW
  }
];

function tagSlug(name: string) {
  const isAsciiOnly = /^[\x00-\x7F]+$/.test(name);
  const asciiSlug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  if (isAsciiOnly && asciiSlug) {
    return asciiSlug;
  }

  let hash = 0;
  for (let index = 0; index < name.length; index += 1) {
    hash = (hash * 31 + name.charCodeAt(index)) >>> 0;
  }

  return `tag-${hash.toString(36)}`;
}

async function main() {
  const created = [];

  for (const article of testArticles) {
    const category = await prisma.category.findUniqueOrThrow({
      where: { slug: article.categorySlug }
    });

    const savedArticle = await prisma.article.upsert({
      where: { originalUrl: article.originalUrl },
      update: {
        title: article.title,
        slug: article.slug,
        summary: article.summary,
        content: article.content,
        categoryId: category.id,
        status: article.status,
        fetchStatus: FetchStatus.SUCCESS,
        aiStatus: AiStatus.FALLBACK_USED,
        isFeatured: article.isFeatured,
        isImportant: article.isImportant,
        deletedAt: null,
        publishedAt:
          article.status === ArticleStatus.PUBLISHED ? new Date() : null
      },
      create: {
        title: article.title,
        slug: article.slug,
        summary: article.summary,
        content: article.content,
        categoryId: category.id,
        status: article.status,
        sourceName: "Stage 4.5 Test",
        sourceUrl: "https://example.com",
        originalUrl: article.originalUrl,
        fetchStatus: FetchStatus.SUCCESS,
        aiStatus: AiStatus.FALLBACK_USED,
        isFeatured: article.isFeatured,
        isImportant: article.isImportant,
        publishedAt:
          article.status === ArticleStatus.PUBLISHED ? new Date() : null
      }
    });

    await prisma.articleTag.deleteMany({
      where: { articleId: savedArticle.id }
    });

    for (const tagName of article.tags) {
      const slug = tagSlug(tagName);
      const existingTag = await prisma.tag.findFirst({
        where: {
          OR: [{ name: tagName }, { slug }]
        }
      });
      const tag = existingTag
        ? await prisma.tag.update({
            where: { id: existingTag.id },
            data: { name: tagName, slug }
          })
        : await prisma.tag.create({
            data: { name: tagName, slug }
          });

      await prisma.articleTag.upsert({
        where: {
          articleId_tagId: {
            articleId: savedArticle.id,
            tagId: tag.id
          }
        },
        update: {},
        create: {
          articleId: savedArticle.id,
          tagId: tag.id
        }
      });
    }

    created.push({
      id: savedArticle.id,
      title: savedArticle.title,
      status: savedArticle.status,
      slug: savedArticle.slug
    });
  }

  console.log(JSON.stringify(created, null, 2));
}

main()
  .finally(async () => {
    await prisma.$disconnect();
  })
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
