import Parser from "rss-parser";
import {
  ArticleStatus,
  CrawlRunStatus,
  FetchStatus,
  Prisma,
  SourceType
} from "@prisma/client";
import { generateArticleDraft } from "@/lib/ai/provider";
import { extractArticleText, fetchWithTimeout } from "@/lib/crawler/extract";
import { getEnabledFeedSources, type FeedSource } from "@/lib/crawler/sources";
import {
  isContentTooShort,
  normalizeWhitespace,
  stripHtml,
  titleFingerprint
} from "@/lib/crawler/text";
import { prisma } from "@/lib/prisma";
import { detectContentLanguage } from "@/lib/language";

type FeedItem = {
  title?: string;
  link?: string;
  guid?: string;
  content?: string;
  contentSnippet?: string;
  summary?: string;
  isoDate?: string;
  pubDate?: string;
};

const parser = new Parser<Record<string, unknown>, FeedItem>({
  timeout: 15000
});

const maxItemsPerSource = Number.parseInt(
  process.env.CRAWL_MAX_ITEMS_PER_SOURCE || "3",
  10
);

function canonicalUrl(url: string) {
  const parsed = new URL(url);
  parsed.hash = "";
  for (const key of ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"]) {
    parsed.searchParams.delete(key);
  }
  return parsed.toString();
}

function getItemUrl(item: FeedItem) {
  const raw = item.link || item.guid || "";
  if (!raw) {
    return null;
  }

  try {
    return canonicalUrl(raw);
  } catch {
    return null;
  }
}

function feedFallbackContent(item: FeedItem) {
  return normalizeWhitespace(
    stripHtml([item.content, item.contentSnippet, item.summary].filter(Boolean).join("\n\n"))
  );
}

function sanitizeFeedXml(input: string) {
  return input.replace(
    /&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[a-fA-F0-9]+;)/g,
    "&amp;"
  );
}

async function upsertSource(source: FeedSource) {
  return prisma.source.upsert({
    where: { url: source.url },
    update: {
      name: source.name,
      type: source.type,
      categoryHint: source.categoryHint,
      isTrusted: source.isTrusted,
      enabled: true
    },
    create: {
      name: source.name,
      url: source.url,
      type: source.type,
      categoryHint: source.categoryHint,
      isTrusted: source.isTrusted,
      enabled: true
    }
  });
}

async function isDuplicate(originalUrl: string, title: string) {
  const existingByUrl = await prisma.article.findUnique({
    where: { originalUrl },
    select: { id: true }
  });

  if (existingByUrl) {
    return true;
  }

  const sameTitleCandidates = await prisma.article.findMany({
    where: {
      title: {
        equals: title,
        mode: "insensitive"
      }
    },
    select: { title: true },
    take: 5
  });

  const fingerprint = titleFingerprint(title);
  return sameTitleCandidates.some((article) => titleFingerprint(article.title) === fingerprint);
}

async function ensureCategory(name: string) {
  const category = await prisma.category.findFirst({
    where: {
      OR: [{ name }, { slug: name }]
    }
  });

  return category;
}

async function saveTags(articleId: number, tags: Array<{ name: string; slug: string }>) {
  for (const tagInput of tags) {
    const existingTag = await prisma.tag.findFirst({
      where: {
        OR: [{ name: tagInput.name }, { slug: tagInput.slug }]
      }
    });
    const tag = existingTag
      ? await prisma.tag.update({
          where: { id: existingTag.id },
          data: { name: tagInput.name, slug: tagInput.slug }
        })
      : await prisma.tag.create({
          data: { name: tagInput.name, slug: tagInput.slug }
        });

    await prisma.articleTag.upsert({
      where: {
        articleId_tagId: {
          articleId,
          tagId: tag.id
        }
      },
      update: {},
      create: {
        articleId,
        tagId: tag.id
      }
    });
  }
}

async function crawlItem(crawlRunId: number, source: FeedSource, item: FeedItem) {
  const title = normalizeWhitespace(stripHtml(item.title || ""));
  const originalUrl = getItemUrl(item);

  if (!title || !originalUrl) {
    await prisma.crawlItem.create({
      data: {
        crawlRunId,
        sourceName: source.name,
        sourceUrl: source.url,
        originalUrl: originalUrl || null,
        title: title || null,
        status: FetchStatus.PARSE_FAILED,
        error: "Missing title or original URL"
      }
    });
    return { created: 0, skippedDuplicate: 0, failed: 1 };
  }

  const duplicate = await isDuplicate(originalUrl, title);
  if (duplicate) {
    await prisma.crawlItem.create({
      data: {
        crawlRunId,
        sourceName: source.name,
        sourceUrl: source.url,
        originalUrl,
        title,
        status: FetchStatus.DUPLICATE,
        error: "Duplicate originalUrl or title"
      }
    });
    return { created: 0, skippedDuplicate: 1, failed: 0 };
  }

  let content = "";
  let fetchStatus: FetchStatus = FetchStatus.SUCCESS;
  let articleStatus: ArticleStatus = ArticleStatus.PUBLISHED;
  let error: string | null = null;

  try {
    content = await extractArticleText(originalUrl);
  } catch (extractError) {
    content = feedFallbackContent(item);
    fetchStatus = FetchStatus.PARSE_FAILED;
    articleStatus = ArticleStatus.PENDING_REVIEW;
    error = extractError instanceof Error ? extractError.message : "Article extraction failed";
  }

  if (!content) {
    content = feedFallbackContent(item);
  }

  if (!content) {
    await prisma.crawlItem.create({
      data: {
        crawlRunId,
        sourceName: source.name,
        sourceUrl: source.url,
        originalUrl,
        title,
        status: FetchStatus.PARSE_FAILED,
        error: error || "No usable content"
      }
    });
    return { created: 0, skippedDuplicate: 0, failed: 1 };
  }

  if (isContentTooShort(content)) {
    fetchStatus = FetchStatus.CONTENT_TOO_SHORT;
    articleStatus = ArticleStatus.PENDING_REVIEW;
    error = error || "Content shorter than threshold";
  }

  const language = detectContentLanguage(`${title}\n${content}`);
  const hasGeminiKey = Boolean(process.env.GEMINI_API_KEY);
  const requiresAiForPublishing = language !== "zh";

  const { draft, fallbackReason } = await generateArticleDraft({
    title,
    content,
    sourceName: source.name,
    sourceCategoryHint: source.categoryHint,
    originalUrl
  });

  if (requiresAiForPublishing && (!hasGeminiKey || fallbackReason)) {
    articleStatus = ArticleStatus.PENDING_REVIEW;
    error =
      error ||
      (language === "en"
        ? "English content requires successful AI translation before publishing"
        : "Unknown-language content requires successful AI processing before publishing");
  }
  const category = await ensureCategory(draft.categoryName);
  const publishedAt = item.isoDate || item.pubDate ? new Date(item.isoDate || item.pubDate || "") : new Date();

  const article = await prisma.article.create({
    data: {
      title: draft.title,
      slug: draft.slug,
      summary: draft.summary,
      content: draft.content,
      categoryId: category?.id || null,
      status: articleStatus,
      sourceName: source.name,
      sourceUrl: source.url,
      originalUrl,
      sourceType: source.type || SourceType.RSS,
      fetchStatus,
      aiStatus: draft.aiStatus,
      isFeatured: draft.isFeatured,
      isImportant: draft.isImportant,
      importanceReason: fallbackReason
        ? [
            draft.importanceReason,
            `AI fallback: ${fallbackReason}`,
            requiresAiForPublishing ? `Language gate: ${language} content held for review` : null
          ]
            .filter(Boolean)
            .join("\n")
        : draft.importanceReason,
      confidence: draft.confidence,
      publishedAt: articleStatus === ArticleStatus.PUBLISHED && !Number.isNaN(publishedAt.getTime()) ? publishedAt : null
    } satisfies Prisma.ArticleUncheckedCreateInput
  });

  await saveTags(article.id, draft.tags);

  await prisma.crawlItem.create({
    data: {
      crawlRunId,
      sourceName: source.name,
      sourceUrl: source.url,
      originalUrl,
      title,
      status: fetchStatus,
      error
    }
  });

  return { created: 1, skippedDuplicate: 0, failed: fetchStatus === FetchStatus.SUCCESS ? 0 : 1 };
}

async function crawlSource(crawlRunId: number, source: FeedSource) {
  await upsertSource(source);

  const response = await fetchWithTimeout(source.url);
  if (!response.ok) {
    throw new Error(`Feed request failed: ${response.status}`);
  }

  const xml = await response.text();
  const feed = await parser.parseString(sanitizeFeedXml(xml));
  const items = feed.items.slice(0, Math.max(1, maxItemsPerSource));
  const result = { total: items.length, created: 0, skippedDuplicate: 0, failed: 0 };

  for (const item of items) {
    try {
      const itemResult = await crawlItem(crawlRunId, source, item);
      result.created += itemResult.created;
      result.skippedDuplicate += itemResult.skippedDuplicate;
      result.failed += itemResult.failed;
    } catch (error) {
      result.failed += 1;
      await prisma.crawlItem.create({
        data: {
          crawlRunId,
          sourceName: source.name,
          sourceUrl: source.url,
          originalUrl: getItemUrl(item),
          title: item.title || null,
          status: FetchStatus.FAILED,
          error: error instanceof Error ? error.message : "Unknown item failure"
        }
      });
    }
  }

  return result;
}

export async function runCrawler() {
  const sources = getEnabledFeedSources();
  const crawlRun = await prisma.crawlRun.create({
    data: {
      status: CrawlRunStatus.RUNNING
    }
  });

  const totals = {
    totalItems: 0,
    createdArticles: 0,
    skippedDuplicates: 0,
    failedItems: 0
  };
  const sourceResults: Array<{ source: string; error?: string; created?: number; total?: number }> = [];

  for (const source of sources) {
    try {
      const result = await crawlSource(crawlRun.id, source);
      totals.totalItems += result.total;
      totals.createdArticles += result.created;
      totals.skippedDuplicates += result.skippedDuplicate;
      totals.failedItems += result.failed;
      sourceResults.push({
        source: source.name,
        total: result.total,
        created: result.created
      });
    } catch (error) {
      totals.failedItems += 1;
      sourceResults.push({
        source: source.name,
        error: error instanceof Error ? error.message : "Unknown source failure"
      });
      await prisma.crawlItem.create({
        data: {
          crawlRunId: crawlRun.id,
          sourceName: source.name,
          sourceUrl: source.url,
          status: FetchStatus.FAILED,
          error: error instanceof Error ? error.message : "Unknown source failure"
        }
      });
    }
  }

  const status =
    totals.createdArticles > 0 && totals.failedItems > 0
      ? CrawlRunStatus.PARTIAL_FAILED
      : totals.failedItems > 0 && totals.createdArticles === 0
        ? CrawlRunStatus.FAILED
        : CrawlRunStatus.SUCCESS;

  const updatedRun = await prisma.crawlRun.update({
    where: { id: crawlRun.id },
    data: {
      finishedAt: new Date(),
      status,
      totalItems: totals.totalItems,
      createdArticles: totals.createdArticles,
      skippedDuplicates: totals.skippedDuplicates,
      failedItems: totals.failedItems,
      error: status === CrawlRunStatus.SUCCESS ? null : "Some sources or items failed"
    }
  });

  return {
    crawlRun: updatedRun,
    sourceResults
  };
}
