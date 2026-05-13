import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function getDatabaseUrlInfo(value?: string) {
  if (!value) {
    return {
      configured: false
    };
  }

  try {
    const parsed = new URL(value);
    return {
      configured: true,
      protocol: parsed.protocol.replace(":", ""),
      host: parsed.hostname,
      port: parsed.port || null,
      database: parsed.pathname.replace(/^\//, "") || null,
      hasPgbouncer: parsed.searchParams.get("pgbouncer") === "true"
    };
  } catch {
    return {
      configured: true,
      parseError: "DATABASE_URL is present but is not a valid URL"
    };
  }
}

function errorToPayload(error: unknown) {
  if (error instanceof Error) {
    return {
      name: error.name,
      message: error.message,
      stack: process.env.NODE_ENV !== "production" ? error.stack : undefined
    };
  }

  return {
    message: String(error)
  };
}

export async function GET() {
  if (process.env.NODE_ENV === "production" && process.env.DEBUG_DB !== "true") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const startedAt = new Date().toISOString();

  try {
    const [categoryCount, publishedArticleCount, latestArticle] =
      await Promise.all([
        prisma.category.count(),
        prisma.article.count({
          where: {
            status: "PUBLISHED",
            deletedAt: null
          }
        }),
        prisma.article.findFirst({
          where: {
            status: "PUBLISHED",
            deletedAt: null
          },
          orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
          select: {
            id: true,
            title: true,
            publishedAt: true,
            createdAt: true
          }
        })
      ]);

    return NextResponse.json({
      ok: true,
      startedAt,
      runtime: "nodejs",
      nodeEnv: process.env.NODE_ENV,
      debugDbEnabled: process.env.DEBUG_DB === "true",
      env: {
        databaseUrl: getDatabaseUrlInfo(process.env.DATABASE_URL),
        directUrlConfigured: Boolean(process.env.DIRECT_URL)
      },
      data: {
        categoryCount,
        publishedArticleCount,
        latestArticle
      },
      prismaError: null
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        startedAt,
        runtime: "nodejs",
        nodeEnv: process.env.NODE_ENV,
        debugDbEnabled: process.env.DEBUG_DB === "true",
        env: {
          databaseUrl: getDatabaseUrlInfo(process.env.DATABASE_URL),
          directUrlConfigured: Boolean(process.env.DIRECT_URL)
        },
        data: null,
        prismaError: errorToPayload(error)
      },
      { status: 500 }
    );
  }
}
