import { config as loadEnv } from "dotenv";
import { SourceType, PrismaClient } from "@prisma/client";
import { generateArticleDraft } from "@/lib/ai/provider";

loadEnv({ path: ".env" });
loadEnv({ path: ".env.local", override: true });

const mode = process.argv[2] || "current";

if (mode === "no-key") {
  delete process.env.GEMINI_API_KEY;
}

if (mode === "bad-key") {
  process.env.GEMINI_API_KEY = "bad-key-for-stage-6";
}

const prisma = new PrismaClient();

async function ensureCategory(name: string) {
  return prisma.category.findFirst({
    where: {
      OR: [{ name }, { slug: name }]
    }
  });
}

async function saveTags(articleId: number, tags: Array<{ name: string; slug: string }>) {
  await prisma.articleTag.deleteMany({ where: { articleId } });

  for (const tagInput of tags) {
    const existing = await prisma.tag.findFirst({
      where: {
        OR: [{ name: tagInput.name }, { slug: tagInput.slug }]
      }
    });
    const tag = existing
      ? await prisma.tag.update({
          where: { id: existing.id },
          data: { name: tagInput.name, slug: tagInput.slug }
        })
      : await prisma.tag.create({
          data: tagInput
        });

    await prisma.articleTag.create({
      data: {
        articleId,
        tagId: tag.id
      }
    });
  }
}

async function main() {
  const input = {
    title: `Stage 6 ${mode}: AI commerce operating signal`,
    content:
      "A platform announced new AI capabilities for sellers, creators, and ecommerce operators. The update can help teams produce product copy faster, analyze customer signals, test short video ideas, and respond to marketplace policy changes with less manual work.",
    sourceName: `Stage 6 ${mode}`,
    sourceCategoryHint: "AI电商",
    originalUrl: `https://example.com/stage6-${mode}`
  };
  const result = await generateArticleDraft(input);
  const category = await ensureCategory(result.draft.categoryName);

  const article = await prisma.article.upsert({
    where: { originalUrl: input.originalUrl },
    update: {
      title: result.draft.title,
      slug: result.draft.slug,
      summary: result.draft.summary,
      content: result.draft.content,
      categoryId: category?.id || null,
      aiStatus: result.draft.aiStatus,
      isFeatured: result.draft.isFeatured,
      isImportant: result.draft.isImportant,
      importanceReason: result.fallbackReason
        ? [result.draft.importanceReason, `AI fallback: ${result.fallbackReason}`]
            .filter(Boolean)
            .join("\n")
        : result.draft.importanceReason,
      confidence: result.draft.confidence
    },
    create: {
      title: result.draft.title,
      slug: result.draft.slug,
      summary: result.draft.summary,
      content: result.draft.content,
      categoryId: category?.id || null,
      status: "PENDING_REVIEW",
      sourceName: input.sourceName,
      sourceUrl: "https://example.com",
      originalUrl: input.originalUrl,
      sourceType: SourceType.RSS,
      aiStatus: result.draft.aiStatus,
      isFeatured: result.draft.isFeatured,
      isImportant: result.draft.isImportant,
      importanceReason: result.fallbackReason
        ? [result.draft.importanceReason, `AI fallback: ${result.fallbackReason}`]
            .filter(Boolean)
            .join("\n")
        : result.draft.importanceReason,
      confidence: result.draft.confidence
    }
  });

  await saveTags(article.id, result.draft.tags);

  console.log(
    JSON.stringify(
      {
        mode,
        provider: result.provider,
        fallbackReason: result.fallbackReason,
        article: {
          id: article.id,
          title: article.title,
          aiStatus: article.aiStatus,
          importanceReason: article.importanceReason
        }
      },
      null,
      2
    )
  );
}

main()
  .finally(async () => {
    await prisma.$disconnect();
  })
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
