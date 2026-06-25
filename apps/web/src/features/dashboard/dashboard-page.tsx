"use client";

import Link from "next/link";
import { ArrowRight, BarChart3, BrainCircuit, Clock3, CreditCard, HelpCircle, History, Sparkles, Zap } from "lucide-react";

import { useAuth } from "@/lib/auth-context";

const recentModules = ["AI中枢", "选品中心", "内容工厂"];
const recentActivities = [
  { title: "生成小个子女装运营方案", module: "AI中枢", time: "今天 09:40" },
  { title: "分析高腰阔腿裤选品方向", module: "选品中心", time: "今天 09:18" },
  { title: "生成图文带货文案", module: "内容工厂", time: "昨天 21:06" },
  { title: "反推图文提示词", module: "AI提示词", time: "昨天 20:42" },
  { title: "记录一条输出质量反馈", module: "自测反馈", time: "昨天 19:30" },
];

export function DashboardPage() {
  const { user } = useAuth();
  const total = user?.ai_quota_total ?? 0;
  const used = user?.ai_quota_used ?? 0;
  const remaining = Math.max(total - used, 0);
  const percent = total > 0 ? Math.min((used / total) * 100, 100) : 0;

  return (
    <section className="page-shell">
      <div className="overflow-hidden rounded-2xl border border-slate-700 bg-[#111827] shadow-2xl shadow-black/35">
        <div className="bg-[linear-gradient(135deg,#4F46E5,#7C3AED,#06B6D4)] p-6 text-white lg:p-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-sm font-semibold text-cyan-100 backdrop-blur">
                <Sparkles className="h-4 w-4" />
                今日概览
              </div>
              <h1 className="mt-5 text-3xl font-semibold leading-tight tracking-normal sm:text-4xl">
                从 AI中枢开始，把今天的带货任务跑起来
              </h1>
              <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-100/90 sm:text-base">
                当前套餐、额度和入口集中在这里。先规划，再进入选品、内容、提示词和素材沉淀。
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Link className="primary-button px-4" href="/ai-hub">
                <BrainCircuit className="h-4 w-4" />
                从 AI中枢开始
              </Link>
              <Link className="secondary-button border-white/20 bg-white/10 px-4 text-white" href="/help">
                <HelpCircle className="h-4 w-4" />
                查看使用指南
              </Link>
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-4">
        <MetricCard icon={<CreditCard className="h-5 w-5" />} label="当前套餐" value={user?.plan ?? "trial"} helper="会员中心可购买额度" />
        <MetricCard icon={<Zap className="h-5 w-5" />} label="剩余额度" value={`${remaining}`} helper={`${used} / ${total} 已用`} />
        <MetricCard icon={<BarChart3 className="h-5 w-5" />} label="今日生成次数" value={`${used}`} helper="当前 MVP 按额度消耗展示" />
        <MetricCard icon={<Clock3 className="h-5 w-5" />} label="最近使用模块" value={recentModules[0]} helper={recentModules.join(" / ")} />
      </div>

      <section className="section-card">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-foreground">AI额度</h2>
            <p className="mt-1 text-sm text-muted-foreground">额度用完后，AI生成接口会提示升级套餐或联系管理员。</p>
          </div>
          <Link className="secondary-button h-9 px-3" href="/billing">
            会员中心
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="mt-5 h-2.5 rounded-full bg-slate-800">
          <div className="h-2.5 rounded-full bg-gradient-to-r from-[#7C3AED] to-[#06B6D4]" style={{ width: `${percent}%` }} />
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-[1fr_0.9fr]">
        <section className="section-card">
          <div className="flex items-center gap-2">
            <BrainCircuit className="h-5 w-5 text-cyan-300" />
            <h2 className="text-lg font-semibold text-foreground">推荐入口</h2>
          </div>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <QuickEntry title="规划今天怎么做" description="用一句话把选品、拆解、内容和提示词串起来。" href="/ai-hub" primary />
            <QuickEntry title="不确定怎么用" description="先看内测使用指南，再按推荐流程跑一遍。" href="/help" />
          </div>
        </section>

        <section className="section-card">
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-cyan-300" />
            <h2 className="text-lg font-semibold text-foreground">最近 5 条历史活动</h2>
          </div>
          <div className="mt-5 space-y-3">
            {recentActivities.map((activity) => (
              <article key={`${activity.module}-${activity.title}`} className="rounded-xl border border-slate-700 bg-slate-800/70 p-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="status-badge">{activity.module}</span>
                    <h3 className="mt-2 text-sm font-semibold text-foreground">{activity.title}</h3>
                  </div>
                  <span className="shrink-0 text-xs text-muted-foreground">{activity.time}</span>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
    </section>
  );
}

function MetricCard({ icon, label, value, helper }: { icon: React.ReactNode; label: string; value: string; helper: string }) {
  return (
    <article className="section-card p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-muted-foreground">{label}</p>
          <p className="mt-3 text-2xl font-semibold tracking-normal text-foreground">{value}</p>
          <p className="mt-2 text-sm text-muted-foreground">{helper}</p>
        </div>
        <div className="rounded-xl bg-gradient-to-br from-violet-500/15 to-cyan-500/15 p-2 text-cyan-300">{icon}</div>
      </div>
    </article>
  );
}

function QuickEntry({ title, description, href, primary = false }: { title: string; description: string; href: string; primary?: boolean }) {
  return (
    <Link className="rounded-xl border border-slate-700 bg-slate-800/70 p-4 transition-all hover:-translate-y-0.5 hover:border-violet-400/50 hover:bg-slate-800 hover:shadow-md" href={href}>
      <h3 className="text-base font-semibold text-foreground">{title}</h3>
      <p className="mt-2 min-h-12 text-sm leading-6 text-muted-foreground">{description}</p>
      <span className={primary ? "mt-4 inline-flex items-center gap-2 text-sm font-semibold text-cyan-300" : "mt-4 inline-flex items-center gap-2 text-sm font-semibold text-foreground"}>
        前往
        <ArrowRight className="h-4 w-4" />
      </span>
    </Link>
  );
}
