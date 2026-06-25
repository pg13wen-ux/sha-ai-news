"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Box,
  Clock3,
  Play,
  RefreshCw,
  Settings2,
  Sparkles,
  Target,
  TrendingUp,
  Users,
} from "lucide-react";

import { friendlyAiError } from "@/lib/ai-ui";
import { apiClient } from "@/lib/api-client";

import type {
  AuthorSnapshot,
  CrawlLog,
  HotProduct,
  MonitorDashboard,
  MonitorTarget,
  TrendPoint,
} from "./monitor-types";


export function MonitorPage() {
  const [dashboard, setDashboard] = useState<MonitorDashboard | null>(null);
  const [targets, setTargets] = useState<MonitorTarget[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshingTargetId, setRefreshingTargetId] = useState("");
  const [error, setError] = useState("");

  const activeTargetCount = useMemo(
    () => targets.filter((target) => target.isActive).length,
    [targets],
  );

  useEffect(() => {
    void loadDashboard();
  }, []);

  async function loadDashboard() {
    setIsLoading(true);
    setError("");
    try {
      const [dashboardResponse, targetsResponse] = await Promise.all([
        apiClient.get<MonitorDashboard>("/api/monitor/dashboard"),
        apiClient.get<{ targets: MonitorTarget[] }>("/api/monitor/targets"),
      ]);
      setDashboard(dashboardResponse.data);
      setTargets(targetsResponse.data.targets);
    } catch (loadError) {
      setError(friendlyAiError(loadError, "加载抖音监控看板"));
    } finally {
      setIsLoading(false);
    }
  }

  async function crawlNow(targetId: string) {
    setRefreshingTargetId(targetId);
    setError("");
    try {
      await apiClient.post(`/api/monitor/targets/${targetId}/crawl-now`);
      await loadDashboard();
    } catch (crawlError) {
      setError(friendlyAiError(crawlError, "触发立即采集"));
    } finally {
      setRefreshingTargetId("");
    }
  }

  return (
    <section className="page-shell">
      <div className="overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl shadow-black/30">
        <div className="bg-[radial-gradient(circle_at_top_right,rgba(34,211,238,0.28),transparent_34rem),linear-gradient(135deg,#312E81,#6D28D9_52%,#0E7490)] p-6 text-white lg:p-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <span className="page-kicker border-white/15 bg-white/10 text-cyan-100">
                <Activity className="h-4 w-4" />
                抖音公开数据追踪
              </span>
              <h1 className="mt-5 text-3xl font-semibold sm:text-4xl">抖音数据监控</h1>
              <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-100/85 sm:text-base">
                持续追踪达人热度、爆款商品和采集状态，把变化信号集中到一张看板。
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <button className="secondary-button border-white/20 bg-white/10 text-white" onClick={loadDashboard} type="button">
                <RefreshCw className="h-4 w-4" />
                刷新看板
              </button>
              <Link className="primary-button" href="/monitor/targets">
                <Settings2 className="h-4 w-4" />
                管理监控目标
              </Link>
            </div>
          </div>
        </div>
      </div>

      {error ? <div className="rounded-xl border border-red-400/40 bg-red-500/10 p-4 text-sm text-red-200">{error}</div> : null}

      {isLoading ? <DashboardSkeleton /> : dashboard ? (
        <>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <MetricCard icon={<Target className="h-5 w-5" />} label="监控目标" value={dashboard.targetCount} helper={`${activeTargetCount} 个正在运行`} />
            <MetricCard icon={<RefreshCw className="h-5 w-5" />} label="今日采集" value={dashboard.todayCrawlCount} helper="自动与手动采集合计" />
            <MetricCard icon={<Sparkles className="h-5 w-5" />} label="新增爆款" value={dashboard.newHotProductCount} helper="今日新增商品记录" />
            <MetricCard icon={<AlertTriangle className="h-5 w-5" />} label="失败次数" value={dashboard.failedCrawlCount} helper="连续失败会自动暂停" danger={dashboard.failedCrawlCount > 0} />
          </div>

          <div className="grid gap-6 xl:grid-cols-[1.35fr_0.65fr]">
            <section className="section-card overflow-hidden">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-lg font-semibold">近 7 天趋势</h2>
                  <p className="mt-1 text-sm text-muted-foreground">达人粉丝热度与新增爆款数量</p>
                </div>
                <div className="flex gap-3 text-xs text-muted-foreground">
                  <Legend color="bg-cyan-400" label="达人热度" />
                  <Legend color="bg-violet-400" label="爆款" />
                </div>
              </div>
              <TrendChart trends={dashboard.trends} />
            </section>

            <TargetPanel targets={targets.slice(0, 4)} refreshingTargetId={refreshingTargetId} onCrawl={crawlNow} />
          </div>

          <div className="grid gap-6 xl:grid-cols-2">
            <ProductRanking products={dashboard.hotProducts} />
            <AuthorRanking authors={dashboard.topAuthors} targets={targets} />
          </div>

          <RecentUpdates updates={dashboard.recentUpdates} targets={targets} />
        </>
      ) : null}
    </section>
  );
}

function MetricCard({ icon, label, value, helper, danger = false }: { icon: React.ReactNode; label: string; value: number; helper: string; danger?: boolean }) {
  return (
    <article className="section-card p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-muted-foreground">{label}</p>
          <p className="mt-3 text-3xl font-semibold">{formatCount(value)}</p>
          <p className="mt-2 text-xs text-muted-foreground">{helper}</p>
        </div>
        <div className={danger ? "rounded-xl bg-red-500/15 p-2 text-red-300" : "rounded-xl bg-cyan-500/10 p-2 text-cyan-300"}>{icon}</div>
      </div>
    </article>
  );
}

function TrendChart({ trends }: { trends: TrendPoint[] }) {
  const followerPoints = chartPoints(trends.map((item) => item.followerCount));
  const productPoints = chartPoints(trends.map((item) => item.hotProductCount));

  return (
    <div className="mt-6">
      <div className="relative h-56 rounded-xl border border-slate-700 bg-slate-950/45 p-4">
        <div className="absolute inset-x-4 top-1/4 border-t border-dashed border-slate-700" />
        <div className="absolute inset-x-4 top-1/2 border-t border-dashed border-slate-700" />
        <div className="absolute inset-x-4 top-3/4 border-t border-dashed border-slate-700" />
        <svg aria-label="近7天数据趋势" className="relative h-full w-full overflow-visible" preserveAspectRatio="none" viewBox="0 0 600 180">
          <polyline fill="none" points={followerPoints} stroke="#22d3ee" strokeLinecap="round" strokeLinejoin="round" strokeWidth="4" vectorEffect="non-scaling-stroke" />
          <polyline fill="none" points={productPoints} stroke="#a78bfa" strokeLinecap="round" strokeLinejoin="round" strokeWidth="4" vectorEffect="non-scaling-stroke" />
        </svg>
      </div>
      <div className="mt-3 grid grid-cols-7 gap-1 text-center text-[11px] text-muted-foreground">
        {trends.map((item) => <span key={item.date}>{item.date.slice(5)}</span>)}
      </div>
    </div>
  );
}

function TargetPanel({ targets, refreshingTargetId, onCrawl }: { targets: MonitorTarget[]; refreshingTargetId: string; onCrawl: (targetId: string) => void }) {
  return (
    <section className="section-card">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">监控目标</h2>
          <p className="mt-1 text-sm text-muted-foreground">快速查看并触发采集</p>
        </div>
        <Link className="text-sm font-semibold text-cyan-300" href="/monitor/targets">全部 <ArrowRight className="inline h-4 w-4" /></Link>
      </div>
      <div className="mt-5 space-y-3">
        {targets.length ? targets.map((target) => (
          <article className="rounded-xl border border-slate-700 bg-slate-800/60 p-3" key={target.id}>
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{target.name || target.targetId}</p>
                <p className="mt-1 text-xs text-muted-foreground">{target.type === "author" ? "达人" : "商品"} · 每 {target.frequency} 分钟</p>
              </div>
              <button className="action-button h-9 min-h-9 px-3" disabled={!target.isActive || refreshingTargetId === target.id} onClick={() => onCrawl(target.id)} type="button">
                <Play className="h-3.5 w-3.5" />
                {refreshingTargetId === target.id ? "排队中" : "采集"}
              </button>
            </div>
          </article>
        )) : <div className="empty-state">还没有监控目标，先添加一个达人或商品。</div>}
      </div>
    </section>
  );
}

function ProductRanking({ products }: { products: HotProduct[] }) {
  return (
    <section className="section-card">
      <div className="flex items-center gap-2"><Box className="h-5 w-5 text-violet-300" /><h2 className="text-lg font-semibold">爆款排行</h2></div>
      <div className="mt-5 space-y-3">
        {products.length ? products.slice(0, 10).map((product, index) => (
          <article className="flex items-center gap-4 rounded-xl border border-slate-700 bg-slate-800/60 p-3" key={product.id}>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-500/15 text-sm font-bold text-violet-200">{index + 1}</span>
            <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{product.title}</p><p className="mt-1 text-xs text-muted-foreground">销量 {formatCount(product.salesCount)} · 佣金 {Number(product.commissionRate).toFixed(1)}%</p></div>
            <span className="text-sm font-semibold text-cyan-300">¥{Number(product.price).toFixed(2)}</span>
          </article>
        )) : <div className="empty-state">采集到的爆款商品会显示在这里。</div>}
      </div>
    </section>
  );
}

function AuthorRanking({ authors, targets }: { authors: AuthorSnapshot[]; targets: MonitorTarget[] }) {
  return (
    <section className="section-card">
      <div className="flex items-center gap-2"><Users className="h-5 w-5 text-cyan-300" /><h2 className="text-lg font-semibold">达人排行</h2></div>
      <div className="mt-5 space-y-3">
        {authors.length ? authors.slice(0, 10).map((author, index) => {
          const target = targets.find((item) => item.id === author.targetId);
          return (
            <article className="flex items-center gap-4 rounded-xl border border-slate-700 bg-slate-800/60 p-3" key={author.id}>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-cyan-500/10 text-sm font-bold text-cyan-200">{index + 1}</span>
              <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{target?.name || `达人 ${index + 1}`}</p><p className="mt-1 text-xs text-muted-foreground">作品 {formatCount(author.videoCount)} · 均赞 {formatCount(author.avgLikes)}</p></div>
              <span className="text-sm font-semibold">{formatCount(author.followerCount)} 粉丝</span>
            </article>
          );
        }) : <div className="empty-state">达人快照完成后会生成粉丝排行。</div>}
      </div>
    </section>
  );
}

function RecentUpdates({ updates, targets }: { updates: CrawlLog[]; targets: MonitorTarget[] }) {
  return (
    <section className="section-card">
      <div className="flex items-center gap-2"><Clock3 className="h-5 w-5 text-cyan-300" /><h2 className="text-lg font-semibold">最近更新</h2></div>
      <div className="mt-5 overflow-hidden rounded-xl border border-slate-700">
        {updates.length ? updates.map((update) => {
          const target = targets.find((item) => item.id === update.targetId);
          return (
            <div className="grid gap-2 border-b border-slate-700 px-4 py-3 text-sm last:border-b-0 sm:grid-cols-[minmax(0,1fr)_7rem_8rem_9rem]" key={update.id}>
              <span className="truncate font-medium">{target?.name || target?.targetId || update.targetId}</span>
              <span className={statusClass(update.status)}>{statusLabel(update.status)}</span>
              <span className="text-muted-foreground">{update.dataCount} 条数据</span>
              <span className="text-muted-foreground">{formatDate(update.startedAt)}</span>
            </div>
          );
        }) : <div className="p-5 text-sm text-muted-foreground">暂无采集记录</div>}
      </div>
    </section>
  );
}

function Legend({ color, label }: { color: string; label: string }) { return <span className="inline-flex items-center gap-1.5"><span className={`h-2 w-2 rounded-full ${color}`} />{label}</span>; }

function chartPoints(values: number[]) {
  const max = Math.max(...values, 1);
  const denominator = Math.max(values.length - 1, 1);
  return values.map((value, index) => `${(index / denominator) * 600},${170 - (value / max) * 150}`).join(" ");
}

function formatCount(value: number) { return new Intl.NumberFormat("zh-CN", { notation: value >= 10000 ? "compact" : "standard", maximumFractionDigits: 1 }).format(value); }
function formatDate(value: string) { return new Intl.DateTimeFormat("zh-CN", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(value)); }
function statusLabel(status: CrawlLog["status"]) { return { running: "采集中", success: "成功", failed: "失败" }[status]; }
function statusClass(status: CrawlLog["status"]) { return status === "success" ? "success-badge w-fit" : status === "failed" ? "status-badge w-fit border-red-400/40 text-red-300" : "status-badge w-fit border-cyan-400/40 text-cyan-300"; }

function DashboardSkeleton() { return <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 4 }, (_, index) => <div className="h-32 animate-pulse rounded-xl border border-slate-700 bg-slate-800/70" key={index} />)}</div>; }
