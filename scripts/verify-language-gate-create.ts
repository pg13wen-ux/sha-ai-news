import { config as loadEnv } from "dotenv";
import { ArticleStatus, FetchStatus, SourceType, PrismaClient } from "@prisma/client";
import { generateArticleDraft } from "@/lib/ai/provider";
import { detectContentLanguage } from "@/lib/language";

loadEnv({ path: ".env" });
loadEnv({ path: ".env.local", override: true });
delete process.env.GEMINI_API_KEY;

const prisma = new PrismaClient();

async function main() {
  const input = {
    title: "Stage language gate: English AI commerce story must not publish",
    content:
      "A marketplace platform introduced AI tools for sellers, creators, and ecommerce operators. The update helps teams generate product content, test short videos, and react to policy changes faster. This English article should not be published without successful AI translation.",
    sourceName: "Language Gate Verification",
    sourceCategoryHint: "AI电商",
    originalUrl: `https://example.com/language-gate-${Date.now()}`
  };
  const language = detectContentLanguage(`${input.title}\n${input.content}`);
  const result = await generateArticleDraft(input);
  const category = await prisma.category.findFirst({
    where: { name: result.draft.categoryName }
  });
  const status =
    language === "zh" || (process.env.GEMINI_API_KEY && !result.fallbackReason)
      ? ArticleStatus.PUBLISHED
      : ArticleStatus.PENDING_REVIEW;

  const article = await prisma.article.create({
    data: {
      title: result.draft.title,
      slug: result.draft.slug,
      summary: result.draft.summary,
      content: result.draft.content,
      categoryId: category?.id || null,
      status,
      sourceName: input.sourceName,
      sourceUrl: "https://example.com",
      originalUrl: input.originalUrl,
      sourceType: SourceType.RSS,
      fetchStatus: FetchStatus.SUCCESS,
      aiStatus: result.draft.aiStatus,
      isFeatured: result.draft.isFeatured,
      isImportant: result.draft.isImportant,
      importanceReason: [
        result.draft.importanceReason,
        result.fallbackReason ? `AI fallback: ${result.fallbackReason}` : null,
        status === ArticleStatus.PENDING_REVIEW
          ? `Language gate: ${language} content held for review`
          : null
      ]
        .filter(Boolean)
        .join("\n"),
      confidence: result.draft.confidence,
      publishedAt: status === ArticleStatus.PUBLISHED ? new Date() : null
    }
  });

  console.log(
    JSON.stringify(
      {
        id: article.id,
        language,
        status: article.status,
        aiStatus: article.aiStatus,
        title: article.title,
        importanceReason: article.importanceReason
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
