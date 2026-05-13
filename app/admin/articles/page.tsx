import type { Metadata } from "next";
import Link from "next/link";
import {
  aiStatusLabels,
  articleStatusLabels,
  articleStatusOptions,
  fetchStatusLabels,
  getAdminArticles,
  parseArticleStatus
} from "@/lib/admin-articles";
import { requireAdmin } from "@/lib/admin-auth";
import { formatDate } from "@/lib/articles";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "文章管理 | 沙兄的AI资讯站",
  description: "管理沙兄的AI资讯站后台文章。"
};

type AdminArticlesPageProps = {
  searchParams: Promise<{
    q?: string;
    status?: string;
    deleted?: string;
  }>;
};

export default async function AdminArticlesPage({
  searchParams
}: AdminArticlesPageProps) {
  await requireAdmin();

  const params = await searchParams;
  const query = params.q?.trim() || undefined;
  const status = parseArticleStatus(params.status);
  const articles = await getAdminArticles({ query, status });

  return (
    <main className="mx-auto max-w-6xl px-6 py-10">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <div>
          <Link className="text-sm text-accent hover:text-ink" href="/admin">
            返回后台首页
          </Link>
          <h1 className="mt-3 text-3xl font-semibold text-ink">文章管理</h1>
          <p className="mt-3 text-sm leading-6 text-muted">
            查看、筛选并编辑抓取后的文章内容和发布状态。
          </p>
        </div>
      </header>

      <section className="mt-6 border border-line bg-white p-4">
        <form action="/admin/articles" className="grid gap-3 md:grid-cols-[1fr_220px_auto]">
          <input
            className="min-h-11 border border-line px-3 text-sm outline-none focus:border-accent"
            defaultValue={query}
            name="q"
            placeholder="搜索标题、摘要或正文"
            type="search"
          />
          <select
            className="min-h-11 border border-line px-3 text-sm outline-none focus:border-accent"
            defaultValue={status || ""}
            name="status"
          >
            <option value="">全部状态</option>
            {articleStatusOptions.map((item) => (
              <option key={item} value={item}>
                {articleStatusLabels[item]}
              </option>
            ))}
          </select>
          <button
            className="min-h-11 bg-ink px-5 text-sm font-medium text-white hover:bg-accent"
            type="submit"
          >
            筛选
          </button>
        </form>

        {params.deleted ? (
          <p className="mt-3 text-sm text-accent">文章已软删除。</p>
        ) : null}
      </section>

      <section className="mt-6 overflow-x-auto border border-line bg-white">
        <table className="w-full min-w-[980px] border-collapse text-left text-sm">
          <thead className="border-b border-line bg-paper text-ink">
            <tr>
              <th className="px-4 py-3 font-medium">标题</th>
              <th className="px-4 py-3 font-medium">分类</th>
              <th className="px-4 py-3 font-medium">状态</th>
              <th className="px-4 py-3 font-medium">抓取状态</th>
              <th className="px-4 py-3 font-medium">AI 状态</th>
              <th className="px-4 py-3 font-medium">发布时间</th>
              <th className="px-4 py-3 font-medium">更新时间</th>
              <th className="px-4 py-3 font-medium">操作</th>
            </tr>
          </thead>
          <tbody>
            {articles.length > 0 ? (
              articles.map((article) => (
                <tr className="border-b border-line last:border-b-0" key={article.id}>
                  <td className="max-w-sm px-4 py-3">
                    <p className="line-clamp-2 font-medium text-ink">{article.title}</p>
                    <p className="mt-1 text-xs text-muted">ID: {article.id}</p>
                  </td>
                  <td className="px-4 py-3 text-muted">
                    {article.category?.name || "未分类"}
                  </td>
                  <td className="px-4 py-3 text-muted">
                    {articleStatusLabels[article.status]}
                  </td>
                  <td className="px-4 py-3 text-muted">
                    {fetchStatusLabels[article.fetchStatus]}
                  </td>
                  <td className="px-4 py-3 text-muted">
                    {aiStatusLabels[article.aiStatus]}
                  </td>
                  <td className="px-4 py-3 text-muted">
                    {formatDate(article.publishedAt)}
                  </td>
                  <td className="px-4 py-3 text-muted">
                    {formatDate(article.updatedAt)}
                  </td>
                  <td className="px-4 py-3">
                    <Link
                      className="text-accent hover:text-ink"
                      href={`/admin/articles/${article.id}`}
                    >
                      编辑
                    </Link>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td className="px-4 py-10 text-center text-muted" colSpan={8}>
                  暂无文章。后续抓取流程接入后，这里会显示全部状态文章。
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
    </main>
  );
}
