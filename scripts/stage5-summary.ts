import { config as loadEnv } from "dotenv";
import { PrismaClient } from "@prisma/client";

loadEnv({ path: ".env" });
loadEnv({ path: ".env.local", override: true });

const prisma = new PrismaClient();

async function main() {
  const latestRun = await prisma.crawlRun.findFirst({
    orderBy: { id: "desc" },
    include: {
      items: {
        orderBy: { id: "desc" },
        take: 8
      }
    }
  });
  const sourceCounts = await prisma.article.groupBy({
    by: ["sourceName", "status"],
    where: {
      sourceName: {
        not: null
      }
    },
    _count: { _all: true },
    orderBy: [{ sourceName: "asc" }, { status: "asc" }]
  });
  const totals = await prisma.article.groupBy({
    by: ["status"],
    where: {
      sourceName: {
        not: null
      }
    },
    _count: { _all: true }
  });

  console.log(
    JSON.stringify(
      {
        latestRun,
        totals,
        sourceCounts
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
