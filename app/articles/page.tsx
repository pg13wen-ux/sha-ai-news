import type { Metadata } from "next";
import { ArticleCard } from "@/components/article-card";
import { EmptyState } from "@/components/empty-state";
import { SearchFilters } from "@/components/search-filters";
import { SiteHeader } from "@/components/site-header";
import { getCategories, getPublishedArticles, getTags } from "@/lib/articles";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "资讯库 | 沙兄的AI资讯站",
  description: "浏览 AI 商业化、AI 带货、电商、跨境电商和平台规则相关中文资讯。"
};

type ArticlesPageProps = {
  searchParams: Promise<{
    q?: string;
    category?: string;
    tag?: string;
  }>;
};

export default async function ArticlesPage({ searchParams }: ArticlesPageProps) {
  const params = await searchParams;
  const query = params.q?.trim() || undefined;
  const category = params.category?.trim() || undefined;
  const tag = params.tag?.trim() || undefined;
  const [articles, categories, tags] = await Promise.all([
    getPublishedArticles({ query, category, tag }),
    getCategories(),
    getTags()
  ]);

  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <section className="relative overflow-hidden rounded-2xl border border-white/70 bg-white/80 p-5 shadow-soft backdrop-blur sm:p-7">
          <div className="absolute right-0 top-0 h-40 w-40 rounded-full bg-brand-cyan/20 blur-3xl" />
          <div className="relative flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="text-sm font-semibold text-accent">全部资讯</p>
              <h1 className="mt-2 text-3xl font-semibold text-ink sm:text-4xl">
                AI商业化资讯库
              </h1>
              <p className="mt-3 max-w-2xl text-sm leading-7 text-muted">
                按关键词、分类和标签筛选已发布内容，只展示中文且已发布的资讯。
              </p>
            </div>
            <p className="inline-flex w-fit rounded-full border border-line bg-white px-4 py-2 text-sm text-muted shadow-sm">
              当前结果 <span className="mx-1 font-semibold text-brand-blue">{articles.length}</span> 篇
            </p>
          </div>
        </section>

        <div className="mt-5">
          <SearchFilters
            categories={categories}
            category={category}
            query={query}
            tag={tag}
            tags={tags}
          />
        </div>

        <section className="mt-5 grid gap-4">
          {articles.length > 0 ? (
            articles.map((article) => (
              <ArticleCard article={article} key={article.id} />
            ))
          ) : (
            <EmptyState
              description="当前没有符合条件的已发布文章。可以换一个关键词，或清空分类和标签筛选。"
              title="没有找到文章"
            />
          )}
        </section>
      </main>
    </>
  );
}
