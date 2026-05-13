import { config as loadEnv } from "dotenv";
import { PrismaClient } from "@prisma/client";

loadEnv({ path: ".env" });
loadEnv({ path: ".env.local", override: true });

const prisma = new PrismaClient();

async function main() {
  const categories = await prisma.category.findMany({
    orderBy: { sortOrder: "asc" },
    select: { name: true, slug: true }
  });

  const articles = await prisma.article.findMany({
    where: {
      originalUrl: {
        startsWith: "https://example.com/stage45"
      }
    },
    orderBy: { id: "asc" },
    select: {
      id: true,
      title: true,
      status: true,
      deletedAt: true,
      publishedAt: true,
      category: { select: { slug: true } },
      articleTags: { select: { tag: { select: { name: true, slug: true } } } }
    }
  });

  console.log(
    JSON.stringify(
      {
        categoryCount: categories.length,
        categories,
        articles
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
