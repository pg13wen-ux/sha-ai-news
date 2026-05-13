import { config as loadEnv } from "dotenv";
import { ArticleStatus, PrismaClient } from "@prisma/client";
import { detectContentLanguage } from "@/lib/language";

loadEnv({ path: ".env" });
loadEnv({ path: ".env.local", override: true });

const prisma = new PrismaClient();

async function main() {
  const publishedArticles = await prisma.article.findMany({
    where: {
      status: ArticleStatus.PUBLISHED,
      deletedAt: null
    },
    select: {
      id: true,
      title: true,
      content: true,
      importanceReason: true
    }
  });

  const held = [];
  const kept = [];

  for (const article of publishedArticles) {
    const language = detectContentLanguage(`${article.title}\n${article.content}`);

    if (language === "zh") {
      kept.push({ id: article.id, title: article.title, language });
      continue;
    }

    await prisma.article.update({
      where: { id: article.id },
      data: {
        status: ArticleStatus.PENDING_REVIEW,
        publishedAt: null,
        importanceReason: [
          article.importanceReason,
          `Language gate repair: ${language} content moved from published to pending review`
        ]
          .filter(Boolean)
          .join("\n")
      }
    });

    held.push({ id: article.id, title: article.title, language });
  }

  console.log(
    JSON.stringify(
      {
        scanned: publishedArticles.length,
        heldCount: held.length,
        keptCount: kept.length,
        held,
        kept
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
