import { ArticleStatus } from "@prisma/client";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  publishArticle,
  softDeleteArticle,
  unpublishArticle,
  updateArticle
} from "@/app/admin/articles/actions";
import {
  aiStatusLabels,
  articleStatusLabels,
  fetchStatusLabels,
  getAdminArticleById,
  getAdminCategories
} from "@/lib/admin-articles";
import { requireAdmin } from "@/lib/admin-auth";
import { formatDate } from "@/lib/articles";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "编辑文章 | 沙兄的AI资讯站",
  description: "编辑后台文章内容和发布状态。"
};

type AdminArticleEditPageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    saved?: string;
    error?: string;
  }>;
};

function parseId(id: string) {
  const parsed = Number.parseInt(id, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export default async function AdminArticleEditPage({
  params,
  searchParams
}: AdminArticleEditPageProps) {
  await requireAdmin();

  const [{ id: idParam }, query] = await Promise.all([params, searchParams]);
  const id = parseId(idParam);

  if (!id) {
    notFound();
  }

  const [article, categories] = await Promise.all([
    getAdminArticleById(id),
    getAdminCategories()
  ]);

  if (!article) {
    notFound();
  }

  const tags = article.articleTags.map((item) => item.tag.name).join(", ");

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <header className="border-b border-line pb-6">
        <Link className="text-sm text-accent hover:text-ink" href="/admin/articles">
          返回文章列表
        </Link>
        <h1 className="mt-3 text-3xl font-semibold text-ink">编辑文章</h1>
        <div className="mt-3 flex flex-wrap gap-3 text-sm text-muted">
          <span>状态：{articleStatusLabels[article.status]}</span>
          <span>抓取：{fetchStatusLabels[article.fetchStatus]}</span>
          <span>AI：{aiStatusLabels[article.aiStatus]}</span>
          <span>更新：{formatDate(article.updatedAt)}</span>
        </div>
        {query.saved ? (
          <p className="mt-3 text-sm text-accent">保存成功。</p>
        ) : null}
        {query.error === "missing-fields" ? (
          <p className="mt-3 text-sm text-red-600">标题、摘要和正文不能为空。</p>
        ) : null}
      </header>

      <form action={updateArticle} className="mt-8 space-y-6">
        <input name="id" type="hidden" value={article.id} />

        <label className="block">
          <span className="text-sm font-medium text-ink">标题</span>
          <input
            className="mt-2 min-h-11 w-full border border-line px-3 text-sm outline-none focus:border-accent"
            defaultValue={article.title}
            name="title"
            required
          />
        </label>

        <label className="block">
          <span className="text-sm font-medium text-ink">摘要</span>
          <textarea
            className="mt-2 min-h-28 w-full border border-line px-3 py-2 text-sm leading-6 outline-none focus:border-accent"
            defaultValue={article.summary}
            name="summary"
            required
          />
        </label>

        <label className="block">
          <span className="text-sm font-medium text-ink">正文</span>
          <textarea
            className="mt-2 min-h-96 w-full border border-line px-3 py-2 text-sm leading-7 outline-none focus:border-accent"
            defaultValue={article.content}
            name="content"
            required
          />
        </label>

        <div className="grid gap-6 md:grid-cols-2">
          <label className="block">
            <span className="text-sm font-medium text-ink">分类</span>
            <select
              className="mt-2 min-h-11 w-full border border-line px-3 text-sm outline-none focus:border-accent"
              defaultValue={article.categoryId || ""}
              name="categoryId"
            >
              <option value="">未分类</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-sm font-medium text-ink">标签</span>
            <input
              className="mt-2 min-h-11 w-full border border-line px-3 text-sm outline-none focus:border-accent"
              defaultValue={tags}
              name="tags"
              placeholder="用逗号分隔多个标签"
            />
          </label>
        </div>

        <div className="flex flex-wrap gap-5 border-y border-line py-4">
          <label className="flex items-center gap-2 text-sm text-ink">
            <input defaultChecked={article.isFeatured} name="isFeatured" type="checkbox" />
            精选
          </label>
          <label className="flex items-center gap-2 text-sm text-ink">
            <input defaultChecked={article.isImportant} name="isImportant" type="checkbox" />
            重要
          </label>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            className="bg-ink px-5 py-3 text-sm font-medium text-white hover:bg-accent"
            type="submit"
          >
            保存文章
          </button>
        </div>
      </form>

      <section className="mt-8 border border-line bg-white p-4">
        <h2 className="text-lg font-semibold text-ink">发布操作</h2>
        <div className="mt-4 flex flex-wrap gap-3">
          <form action={publishArticle}>
            <input name="id" type="hidden" value={article.id} />
            <button
              className="border border-line px-4 py-2 text-sm font-medium text-ink hover:border-accent hover:text-accent"
              type="submit"
            >
              发布
            </button>
          </form>

          <form action={unpublishArticle}>
            <input name="id" type="hidden" value={article.id} />
            <button
              className="border border-line px-4 py-2 text-sm font-medium text-ink hover:border-accent hover:text-accent"
              disabled={article.status !== ArticleStatus.PUBLISHED}
              type="submit"
            >
              取消发布
            </button>
          </form>

          <form action={softDeleteArticle}>
            <input name="id" type="hidden" value={article.id} />
            <button
              className="border border-red-200 px-4 py-2 text-sm font-medium text-red-700 hover:border-red-500"
              type="submit"
            >
              软删除
            </button>
          </form>
        </div>
        <p className="mt-3 text-sm leading-6 text-muted">
          取消发布会把文章状态改为待审核；软删除会设置已删除状态并写入删除时间。
        </p>
      </section>
    </main>
  );
}
