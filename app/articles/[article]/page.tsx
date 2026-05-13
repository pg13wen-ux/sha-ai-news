import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CopyLinkButton } from "@/components/copy-link-button";
import { SiteHeader } from "@/components/site-header";
import {
  formatDate,
  getArticleById,
  parseArticleParam
} from "@/lib/articles";

export const dynamic = "force-dynamic";

type ArticlePageProps = {
  params: Promise<{
    article: string;
  }>;
};

export async function generateMetadata({
  params
}: ArticlePageProps): Promise<Metadata> {
  const { article: articleParam } = await params;
  const id = parseArticleParam(articleParam);

  if (!id) {
    return {
      title: "文章不存在 | 沙兄的AI资讯站"
    };
  }

  const article = await getArticleById(id);

  if (!article) {
    return {
      title: "文章不存在 | 沙兄的AI资讯站"
    };
  }

  return {
    title: `${article.title} | 沙兄的AI资讯站`,
    description: article.summary,
    openGraph: {
      title: article.title,
      description: article.summary,
      type: "article",
      publishedTime: article.publishedAt?.toISOString(),
      images: article.coverImage ? [article.coverImage] : undefined
    }
  };
}

export default async function ArticleDetailPage({ params }: ArticlePageProps) {
  const { article: articleParam } = await params;
  const id = parseArticleParam(articleParam);

  if (!id) {
    notFound();
  }

  const article = await getArticleById(id);

  if (!article) {
    notFound();
  }

  const tags = article.articleTags.map((item) => item.tag);
  const articleDate = article.publishedAt ?? article.createdAt;

  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <Link
          className="inline-flex rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold text-muted shadow-sm transition hover:border-brand-cyan hover:text-brand-blue"
          href="/articles"
        >
          返回资讯库
        </Link>

        <article className="mt-5 grid gap-7 lg:grid-cols-[minmax(0,760px)_300px]">
          <div>
            <header className="relative overflow-hidden rounded-2xl border border-white/70 bg-white/85 p-5 shadow-soft backdrop-blur sm:p-7">
              <div className="absolute right-0 top-0 h-44 w-44 rounded-full bg-brand-cyan/20 blur-3xl" />
              <div className="relative">
                <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
                  {article.category ? (
                    <Link
                      className="rounded-full border border-accent/20 bg-accent/10 px-2.5 py-1 font-semibold text-accent transition hover:bg-accent hover:text-white"
                      href={`/articles?category=${article.category.slug}`}
                    >
                      {article.category.name}
                    </Link>
                  ) : null}
                  {article.isImportant ? (
                    <span className="rounded-full border border-signal/20 bg-signal/10 px-2.5 py-1 font-semibold text-[#9A5B00]">
                      重要
                    </span>
                  ) : null}
                  <time dateTime={articleDate.toISOString()}>
                    {formatDate(articleDate)}
                  </time>
                </div>

                <h1 className="mt-5 text-3xl font-semibold leading-tight text-ink sm:text-4xl">
                  {article.title}
                </h1>
                <p className="mt-5 rounded-2xl border border-line/70 bg-white/80 px-4 py-4 text-base leading-8 text-muted sm:text-lg">
                  {article.summary}
                </p>

                {tags.length > 0 ? (
                  <div className="mt-5 flex flex-wrap gap-2">
                    {tags.map((tag) => (
                      <Link
                        className="rounded-full bg-slate-100 px-2.5 py-1 text-sm font-medium text-slate-600 transition hover:bg-brand-mint hover:text-brand-navy"
                        href={`/articles?tag=${tag.slug}`}
                        key={tag.id}
                      >
                        #{tag.name}
                      </Link>
                    ))}
                  </div>
                ) : null}
              </div>
            </header>

            <div className="article-body mt-6 whitespace-pre-line rounded-2xl border border-line/70 bg-white px-5 py-7 text-[17px] leading-9 text-ink shadow-card sm:px-8 sm:py-8">
              {article.content}
            </div>
          </div>

          <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
            <div className="rounded-2xl border border-line/80 bg-white/90 p-4 shadow-card backdrop-blur">
              <p className="text-sm font-semibold text-ink">分享与来源</p>
              <p className="mt-1 text-xs leading-5 text-muted">
                保留原始来源，方便核对信息背景。
              </p>
              <div className="mt-4 flex flex-col gap-2">
                <CopyLinkButton />
                <a
                  className="rounded-xl border border-line bg-brand-navy px-4 py-2.5 text-center text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-brand-blue hover:shadow-card"
                  href={article.originalUrl}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  查看原文
                </a>
              </div>
            </div>

            <div className="rounded-2xl border border-accent/20 bg-gradient-to-br from-brand-mint/80 to-white p-4 text-sm leading-7 text-[#134E4A] shadow-sm">
              <p className="font-semibold text-brand-navy">透明度说明</p>
              <p className="mt-2">
                本文由系统基于公开信息自动整理生成，仅供参考，请以原始来源为准。
              </p>
            </div>
          </aside>
        </article>
      </main>
    </>
  );
}
