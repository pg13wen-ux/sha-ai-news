import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { loginAdmin } from "@/app/admin/actions";
import { isAdminAuthenticated } from "@/lib/admin-auth";

export const metadata: Metadata = {
  title: "后台登录 | 沙兄的AI资讯站",
  description: "沙兄的AI资讯站后台登录。"
};

type AdminLoginPageProps = {
  searchParams: Promise<{
    error?: string;
    next?: string;
  }>;
};

export default async function AdminLoginPage({
  searchParams
}: AdminLoginPageProps) {
  const authenticated = await isAdminAuthenticated();
  const params = await searchParams;
  const next = params.next || "/admin";

  if (authenticated) {
    redirect(next.startsWith("/admin") ? next : "/admin");
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-6 py-10">
      <section className="w-full max-w-md border border-line bg-white p-6">
        <p className="text-sm font-medium text-accent">后台管理</p>
        <h1 className="mt-2 text-3xl font-semibold text-ink">登录</h1>
        <p className="mt-3 text-sm leading-6 text-muted">
          请输入环境变量中配置的 ADMIN_PASSWORD 或 ADMIN_SECRET。
        </p>

        <form action={loginAdmin} className="mt-6 space-y-4">
          <input name="next" type="hidden" value={next} />
          <label className="block">
            <span className="text-sm font-medium text-ink">后台密码</span>
            <input
              autoComplete="current-password"
              autoFocus
              className="mt-2 min-h-11 w-full border border-line px-3 text-sm outline-none focus:border-accent"
              name="password"
              required
              type="password"
            />
          </label>

          {params.error ? (
            <p className="text-sm text-red-600">密码不正确，请重试。</p>
          ) : null}

          <button
            className="min-h-11 w-full bg-ink px-5 text-sm font-medium text-white hover:bg-accent"
            type="submit"
          >
            登录后台
          </button>
        </form>
      </section>
    </main>
  );
}
