import type { Metadata } from "next";
import Link from "next/link";
import { logoutAdmin } from "@/app/admin/actions";
import { requireAdmin } from "@/lib/admin-auth";

export const metadata: Metadata = {
  title: "后台首页 | 沙兄的AI资讯站",
  description: "沙兄的AI资讯站后台保护页面。"
};

export default async function AdminPage() {
  await requireAdmin();

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-6">
        <div>
          <p className="text-sm font-medium text-accent">后台管理</p>
          <h1 className="mt-2 text-3xl font-semibold text-ink">后台首页</h1>
          <p className="mt-3 text-sm leading-6 text-muted">
            管理已抓取、待审核和已发布的资讯内容。
          </p>
        </div>
        <form action={logoutAdmin}>
          <button
            className="border border-line px-4 py-2 text-sm font-medium text-ink hover:border-accent hover:text-accent"
            type="submit"
          >
            退出登录
          </button>
        </form>
      </header>

      <section className="mt-8 grid gap-4 sm:grid-cols-2">
        <Link
          className="border border-line bg-white p-5 hover:border-accent"
          href="/admin/articles"
        >
          <h2 className="text-xl font-semibold text-ink">文章管理</h2>
          <p className="mt-3 text-sm leading-6 text-muted">
            查看全部状态文章，编辑内容、标签、分类和发布状态。
          </p>
        </Link>
      </section>
    </main>
  );
}
