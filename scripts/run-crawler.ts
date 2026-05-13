import { config as loadEnv } from "dotenv";

loadEnv({ path: ".env" });
loadEnv({ path: ".env.local", override: true });

async function main() {
  const { runCrawler } = await import("@/lib/crawler");
  const { prisma } = await import("@/lib/prisma");

  await runCrawler()
    .then((result) => {
    console.log(
      JSON.stringify(
        {
          crawlRun: result.crawlRun,
          sources: result.sourceResults
        },
        null,
        2
      )
    );
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
