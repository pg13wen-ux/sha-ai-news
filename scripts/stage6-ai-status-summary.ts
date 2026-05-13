import { config as loadEnv } from "dotenv";
import { PrismaClient } from "@prisma/client";

loadEnv({ path: ".env" });
loadEnv({ path: ".env.local", override: true });

const prisma = new PrismaClient();

async function main() {
  const rows = await prisma.article.groupBy({
    by: ["aiStatus"],
    _count: { _all: true },
    orderBy: { aiStatus: "asc" }
  });

  const latest = await prisma.article.findMany({
    orderBy: { id: "desc" },
    take: 8,
    select: {
      id: true,
      title: true,
      sourceName: true,
      status: true,
      aiStatus: true,
      importanceReason: true
    }
  });

  console.log(
    JSON.stringify(
      {
        aiStatusCounts: rows,
        latest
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
