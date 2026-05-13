import { NextRequest, NextResponse } from "next/server";
import { runCrawler } from "@/lib/crawler";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

function getRequestSecret(request: NextRequest) {
  const authHeader = request.headers.get("authorization");
  const bearerToken = authHeader?.startsWith("Bearer ")
    ? authHeader.slice("Bearer ".length).trim()
    : null;

  return (
    bearerToken ||
    request.headers.get("x-cron-secret") ||
    request.nextUrl.searchParams.get("secret")
  );
}

function isAuthorized(request: NextRequest) {
  const configuredSecret = process.env.CRON_SECRET;

  if (!configuredSecret) {
    return false;
  }

  return getRequestSecret(request) === configuredSecret;
}

export async function GET(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await runCrawler();

  return NextResponse.json({
    crawlRun: {
      id: result.crawlRun.id,
      status: result.crawlRun.status,
      startedAt: result.crawlRun.startedAt,
      finishedAt: result.crawlRun.finishedAt,
      totalItems: result.crawlRun.totalItems,
      createdArticles: result.crawlRun.createdArticles,
      skippedDuplicates: result.crawlRun.skippedDuplicates,
      failedItems: result.crawlRun.failedItems,
      error: result.crawlRun.error
    },
    sources: result.sourceResults
  });
}
