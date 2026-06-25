"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import {
  Boxes,
  BrainCircuit,
  CreditCard,
  FileStack,
  FlaskConical,
  HelpCircle,
  Home,
  BarChart3,
  Layers3,
  Library,
  Activity,
  PenLine,
  Search,
  Settings,
  Shirt,
  Sparkles,
  TrendingUp,
  Wand2,
} from "lucide-react";

import { appNavigation } from "@/config/navigation";
import { trackAnalyticsEvent } from "@/lib/analytics";
import { useAuth } from "@/lib/auth-context";
import { cn } from "@/lib/utils";

const iconByHref = {
  "/dashboard": Home,
  "/ai-hub": BrainCircuit,
  "/product-research": Boxes,
  "/monitor": Activity,
  "/viral-analysis": TrendingUp,
  "/rewrite": PenLine,
  "/content-factory": Sparkles,
  "/outfit-assistant": Shirt,
  "/prompt-engine": Wand2,
  "/assets": Library,
  "/batch-tasks": FileStack,
  "/billing": CreditCard,
  "/analytics": BarChart3,
  "/feedback-lab": FlaskConical,
  "/help": HelpCircle,
  "/settings": Settings,
};

const navigationGroups = [
  {
    title: "核心工作流",
    hrefs: ["/ai-hub", "/product-research", "/monitor", "/viral-analysis", "/rewrite", "/content-factory", "/outfit-assistant", "/prompt-engine"],
  },
  {
    title: "资产与任务",
    hrefs: ["/assets", "/batch-tasks"],
  },
  {
    title: "账号与运营",
    hrefs: ["/billing", "/analytics", "/feedback-lab", "/help", "/settings"],
  },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isLoading, logout } = useAuth();
  const dashboardItem = appNavigation.find((item) => item.href === "/dashboard");
  const authMessage = !isLoading && !user ? "登录已过期，请重新登录。" : "正在校验登录状态...";

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace("/login");
    }
  }, [isLoading, router, user]);

  useEffect(() => {
    if (!isLoading && user) {
      void trackAnalyticsEvent("page_view", { path: pathname }, pathname);
    }
  }, [isLoading, pathname, user]);

  if (isLoading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-sm text-slate-200">
        {authMessage}
      </div>
    );
  }

  return (
    <div className="min-h-screen text-foreground">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-72 border-r border-slate-800 bg-[#111827]/95 shadow-[18px_0_50px_rgba(0,0,0,0.35)] backdrop-blur-xl md:flex md:flex-col">
        <div className="flex h-[4.5rem] items-center gap-3 border-b border-slate-800 px-5 py-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#7C3AED] to-[#06B6D4] text-primary-foreground shadow-lg shadow-violet-950/35">
            <Layers3 className="h-5 w-5" />
          </div>
          <div>
            <p className="text-base font-semibold leading-none">抖货AI</p>
            <p className="mt-1 text-xs text-muted-foreground">AI 带货工作台</p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4">
          {dashboardItem ? <NavLink item={dashboardItem} pathname={pathname} /> : null}
          <div className="mt-4 space-y-5">
            {navigationGroups.map((group) => (
              <div key={group.title}>
                <p className="px-3 text-[11px] font-bold uppercase tracking-wide text-slate-500">{group.title}</p>
                <div className="mt-2 space-y-1">
                  {group.hrefs.map((href) => {
                    const item = appNavigation.find((navItem) => navItem.href === href);
                    return item ? <NavLink key={href} item={item} pathname={pathname} /> : null;
                  })}
                </div>
              </div>
            ))}
          </div>
        </nav>
      </aside>

      <div className="md:pl-72">
        <header className="sticky top-0 z-30 border-b border-slate-800 bg-[#111827]/85 shadow-sm shadow-black/20 backdrop-blur-xl">
          <div className="mx-auto flex h-16 max-w-screen-2xl items-center gap-4 px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3 md:hidden">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#7C3AED] to-[#06B6D4] text-primary-foreground shadow-lg shadow-violet-950/35">
                <Layers3 className="h-5 w-5" />
              </div>
              <span className="text-base font-semibold">抖货AI</span>
            </div>

            <div className="relative hidden flex-1 sm:block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                aria-label="搜索"
                className="h-10 w-full max-w-xl rounded-full border border-slate-700 bg-slate-900/80 pl-9 pr-3 text-sm text-slate-100 outline-none transition-all placeholder:text-slate-500 focus:border-violet-400/70 focus:bg-slate-900 focus:ring-4 focus:ring-violet-500/20"
                placeholder="搜索商品、脚本、素材"
                type="search"
              />
            </div>

            <div className="ml-auto flex items-center gap-3">
              <div className="hidden rounded-full border border-violet-400/20 bg-violet-500/15 px-3 py-2 text-sm font-medium text-violet-200 sm:block">
                AI额度{" "}
                <span className="font-bold text-foreground">
                  {user.ai_quota_used} / {user.ai_quota_total}
                </span>
              </div>
              <div className="hidden rounded-full border border-slate-700 bg-slate-900/80 px-3 py-1.5 text-right text-xs leading-5 text-muted-foreground shadow-sm sm:block">
                <p className="font-medium text-foreground">{user.name || user.email}</p>
                <p>{user.plan}</p>
              </div>
              <button
                className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-[#7C3AED] to-[#06B6D4] text-sm font-semibold text-primary-foreground shadow-lg shadow-violet-950/35"
                onClick={() => {
                  logout();
                  router.replace("/login");
                }}
                title="退出登录"
                type="button"
              >
                {(user.name || user.email).slice(0, 1).toUpperCase()}
              </button>
            </div>
          </div>

          <nav className="flex gap-2 overflow-x-auto border-t border-slate-800 bg-[#111827]/90 px-4 py-2 md:hidden">
            {appNavigation.map((item) => {
              const isActive = pathname === item.href;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "shrink-0 rounded-full px-3 py-2 text-sm font-semibold text-muted-foreground",
                    isActive && "bg-[#7C3AED] text-white shadow-sm shadow-violet-950/30",
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </header>

        <main className="mx-auto w-full max-w-screen-2xl px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}

function NavLink({ item, pathname }: { item: { href: string; label: string }; pathname: string }) {
  const Icon = iconByHref[item.href as keyof typeof iconByHref] ?? Home;
  const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);

  return (
    <Link
      href={item.href}
      className={cn(
        "group flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-semibold text-muted-foreground transition-all hover:bg-violet-500/10 hover:text-slate-100",
        isActive && "bg-[#7C3AED]/25 text-white ring-1 ring-violet-400/30 shadow-lg shadow-violet-950/20 hover:bg-[#7C3AED]/30 hover:text-white",
      )}
    >
      <Icon className="h-4 w-4 shrink-0" />
      <span>{item.label}</span>
    </Link>
  );
}
