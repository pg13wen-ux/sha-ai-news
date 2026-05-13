import type { Metadata } from "next";
import Link from "next/link";
import { ArticleCard } from "@/components/article-card";
import { EmptyState } from "@/components/empty-state";
import { SiteHeader } from "@/components/site-header";
import {
  articleHref,
  getCategories,
  getFeaturedArticles,
  getPublishedArticles
} from "@/lib/articles";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "沙兄的AI资讯站 | AI商业化与AI带货资讯",
  description: "面向中文读者的 AI 商业化、AI 带货、电商、跨境电商和平台规则资讯站。"
};

const categoryNotes = [
  "商业化信号",
  "工具与产品",
  "电商运营",
  "短视频带货",
  "跨境与平台",
  "规则变化",
  "案例观察",
  "趋势速览"
];

export default async function Home() {
  const [featuredArticles, latestArticles, categories] = await Promise.all([
    getFeaturedArticles(4),
    getPublishedArticles({}, 10),
    getCategories()
  ]);
  const leadArticle = (featuredArticles[0] || latestArticles[0]) ?? null;
  const sideArticles = (featuredArticles.length > 1
    ? featuredArticles.slice(1, 4)
    : latestArticles.slice(1, 4));
  const feedArticles = latestArticles.filter(
    (article) => article.id !== leadArticle?.id
  );

  return (
    <>
      <SiteHeader />
      <main>
        <section className="relative overflow-hidden border-b border-white/70">
          <div className="absolute inset-0 bg-[linear-gradient(135deg,rgba(11,18,32,0.96),rgba(15,23,42,0.92)_48%,rgba(14,165,164,0.72))]" />
          <div className="absolute left-1/2 top-0 h-72 w-72 -translate-x-1/2 rounded-full bg-brand-cyan/25 blur-3xl" />
          <div className="relative mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 sm:py-14 lg:grid-cols-[1.08fr_0.92fr] lg:items-end">
            <div>
              <p className="inline-flex rounded-full border border-white/15 bg-white/10 px-3 py-1 text-sm font-medium text-brand-mint backdrop-blur">
                中文 AI 商业化情报站
              </p>
              <h1 className="mt-5 max-w-3xl text-4xl font-semibold leading-tight text-white sm:text-5xl">
                追踪 AI 带来的商业机会、平台变化与增长打法
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-8 text-slate-200 sm:text-lg">
                面向中文读者，筛选 AI 工具、电商运营、短视频带货、跨境电商和平台规则的关键信号。
              </p>
              <div className="mt-7 flex flex-wrap gap-3 text-sm font-semibold">
                <Link
                  className="rounded-full bg-white px-5 py-3 text-brand-navy shadow-glow transition hover:-translate-y-0.5"
                  href="/articles"
                >
                  进入资讯库
                </Link>
                <Link
                  className="rounded-full border border-white/20 bg-white/10 px-5 py-3 text-white backdrop-blur transition hover:-translate-y-0.5 hover:bg-white/15"
                  href="/articles?q=AI带货"
                >
                  查看 AI 带货
                </Link>
              </div>
            </div>

            <div className="rounded-2xl border border-white/15 bg-white/10 p-4 shadow-glow backdrop-blur-xl sm:p-5">
              <p className="text-sm font-semibold text-brand-mint">今日重点</p>
              {leadArticle ? (
                <Link href={articleHref(leadArticle)}>
                  <h2 className="mt-3 text-2xl font-semibold leading-snug text-white transition hover:text-brand-mint">
                    {leadArticle.title}
                  </h2>
                  <p className="mt-3 line-clamp-3 text-sm leading-7 text-slate-200">
                    {leadArticle.summary}
                  </p>
                  <div className="mt-5 flex flex-wrap items-center gap-2 text-xs text-slate-300">
                    <span className="rounded-full bg-white/12 px-2.5 py-1">
                      {leadArticle.category?.name || "AI资讯"}
                    </span>
                    <span>精选阅读</span>
                  </div>
                </Link>
              ) : (
                <p className="mt-3 text-sm leading-7 text-slate-200">
                  暂无已发布重点内容，抓取和发布后会自动出现在这里。
                </p>
              )}
            </div>
          </div>
        </section>

        <section className="mx-auto grid max-w-6xl gap-6 px-4 py-8 sm:px-6 lg:grid-cols-[1fr_340px]">
          <div>
            <SectionTitle kicker="Signal" title="值得关注" />
            {leadArticle ? (
              <div className="mt-4">
                <ArticleCard article={leadArticle} priority />
              </div>
            ) : (
              <EmptyState
                description="当前还没有已发布文章。完成抓取和审核后，首页会自动展示最新中文资讯。"
                title="暂无重点内容"
              />
            )}

            {sideArticles.length > 0 ? (
              <div className="mt-4 grid gap-3 md:grid-cols-3">
                {sideArticles.map((article) => (
                  <Link
                    className="group rounded-2xl border border-line/80 bg-white/85 p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-brand-cyan/50 hover:shadow-card"
                    href={articleHref(article)}
                    key={article.id}
                  >
                    <p className="text-xs font-semibold text-accent">
                      {article.category?.name || "资讯"}
                    </p>
                    <h2 className="mt-2 line-clamp-3 text-base font-semibold leading-6 text-ink transition group-hover:text-brand-blue">
                      {article.title}
                    </h2>
                  </Link>
                ))}
              </div>
            ) : null}
          </div>

          <aside>
            <SectionTitle kicker="Topics" title="按主题进入" />
            <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-1">
              {categories.length > 0 ? (
                categories.slice(0, 8).map((category, index) => (
                  <Link
                    className="group rounded-2xl border border-line/80 bg-white/85 p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-brand-cyan/50 hover:shadow-card"
                    href={`/articles?category=${category.slug}`}
                    key={category.id}
                  >
                    <span className="text-sm font-semibold text-ink transition group-hover:text-brand-blue">
                      {category.name}
                    </span>
                    <span className="mt-1 block text-xs leading-5 text-muted">
                      {categoryNotes[index] || "主题浏览"}
                    </span>
                  </Link>
                ))
              ) : (
                <EmptyState
                  description="初始化分类后会在这里显示栏目入口。"
                  title="暂无分类"
                />
              )}
            </div>
          </aside>
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-12 sm:px-6">
          <div className="mb-4 flex items-end justify-between gap-4">
            <SectionTitle kicker="Latest" title="最新资讯流" />
            <Link
              className="rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold text-muted transition hover:border-brand-cyan hover:text-brand-blue"
              href="/articles"
            >
              更多
            </Link>
          </div>
          <div className="grid gap-4">
            {feedArticles.length > 0 ? (
              feedArticles.map((article) => (
                <ArticleCard article={article} key={article.id} />
              ))
            ) : (
              <EmptyState
                description="当前没有更多已发布内容。新的中文 RSS 内容通过抓取和发布后会出现在这里。"
                title="暂无最新资讯"
              />
            )}
          </div>
        </section>
      </main>
    </>
  );
}

function SectionTitle({ kicker, title }: { kicker: string; title: string }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
        {kicker}
      </p>
      <h2 className="mt-1 text-2xl font-semibold text-ink">{title}</h2>
    </div>
  );
}
