import { config as loadEnv } from "dotenv";
import { ArticleStatus, PrismaClient } from "@prisma/client";
import { detectContentLanguage } from "@/lib/language";

loadEnv({ path: ".env" });
loadEnv({ path: ".env.local", override: true });

const prisma = new PrismaClient();

async function main() {
  const articles = await prisma.article.findMany({
    where: {
      deletedAt: null
    },
    orderBy: { id: "desc" },
    take: 80,
    select: {
      id: true,
      title: true,
      status: true,
      content: true,
      sourceName: true,
      aiStatus: true
    }
  });

  const rows = articles.map((article) => ({
    id: article.id,
    title: article.title,
    sourceName: article.sourceName,
    status: article.status,
    aiStatus: article.aiStatus,
    language: detectContentLanguage(`${article.title}\n${article.content}`)
  }));

  console.log(
    JSON.stringify(
      {
        publishedNonChinese: rows.filter(
          (row) => row.status === ArticleStatus.PUBLISHED && row.language !== "zh"
        ),
        latest: rows.slice(0, 20)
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
