"use client";

import { useEffect, useMemo, useState } from "react";
import { Activity, BarChart3, CreditCard, Library, MousePointerClick, RefreshCw, Sparkles } from "lucide-react";

import { friendlyAiError } from "@/lib/ai-ui";
import { apiClient } from "@/lib/api-client";

type CountItem = {
  name: string;
  count: number;
};

type AnalyticsEvent = {
  id: string;
  eventName: string;
  page: string;
  metadata: Record<string, unknown>;
  createdAt: string;
};

type AnalyticsSummary = {
  totalEventsLast7Days: number;
  topModules: CountItem[];
  pageViews: CountItem[];
  generationCounts: CountItem[];
  assetSaveCount: number;
  orderCreateCount: number;
  orderPaidCount: number;
  recentEvents: AnalyticsEvent[];
};

const eventLabels: Record<string, string> = {
  page_view: "页面访问",
  content_generate: "内容工厂生成",
  rewrite_generate: "AI仿写生成",
  viral_analysis_generate: "爆款拆解",
  outfit_generate: "搭配方案生成",
  prompt_generate: "AI提示词生成",
  product_research_generate: "选品中心生成",
  ai_hub_generate: "AI中枢规划",
  asset_save: "保存素材",
  batch_task_create: "创建批量任务",
  order_create: "创建订单",
  order_paid: "支付成功",
  login: "登录",
  register: "注册",
};

export function AnalyticsPage() {
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const mostUsedModule = useMemo(() => summary?.topModules[0]?.name ?? "暂无数据", [summary]);

  useEffect(() => {
    void loadSummary();
  }, []);

  async function loadSummary() {
    setIsLoading(true);
    setError("");

    try {
      const response = await apiClient.get<AnalyticsSummary>("/api/analytics/summary");
      setSummary(response.data);
    } catch (loadError) {
      setError(friendlyAiError(loadError, "加载数据看板"));
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <section className="space-y-6">
      <div className="rounded-lg border bg-white p-6 shadow-sm lg:p-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-sm font-medium text-muted-foreground">当前账号使用数据</p>
            <h1 className="mt-2 text-2xl font-semibold tracking-normal text-foreground sm:text-3xl">数据看板</h1>
            <p className="mt-3 text-sm leading-6 text-muted-foreground sm:text-base">
              查看最近 7 天页面访问、AI 生成、素材保存和订单事件，帮助判断真实用户怎么使用产品。
            </p>
          </div>
          <button
            className="secondary-button px-4"
            onClick={loadSummary}
            type="button"
          >
            <RefreshCw className="h-4 w-4" />
            刷新数据
          </button>
        </div>
      </div>

      {error ? <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm leading-6 text-red-700">{error}</div> : null}

      {isLoading ? (
        <LoadingState />
      ) : summary ? (
        <>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <MetricCard icon={<Activity className="h-5 w-5" />} label="最近7天事件数" value={`${summary.totalEventsLast7Days}`} />
            <MetricCard icon={<Sparkles className="h-5 w-5" />} label="最常用模块" value={labelFor(mostUsedModule)} />
            <MetricCard icon={<Library className="h-5 w-5" />} label="保存素材次数" value={`${summary.assetSaveCount}`} />
            <MetricCard icon={<CreditCard className="h-5 w-5" />} label="支付成功次数" value={`${summary.orderPaidCount}`} />
          </div>

          <div className="grid gap-6 xl:grid-cols-3">
            <RankPanel title="页面访问排行" items={summary.pageViews} icon={<MousePointerClick className="h-5 w-5" />} />
            <RankPanel title="生成次数排行" items={summary.generationCounts} icon={<Sparkles className="h-5 w-5" />} />
            <section className="rounded-lg border bg-white p-5 shadow-sm">
              <div className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-primary" />
                <h2 className="text-lg font-semibold text-foreground">订单与素材</h2>
              </div>
              <div className="mt-5 grid gap-3">
                <StatLine label="保存素材" value={summary.assetSaveCount} />
                <StatLine label="创建订单" value={summary.orderCreateCount} />
                <StatLine label="支付成功" value={summary.orderPaidCount} />
              </div>
            </section>
          </div>

          <section className="rounded-lg border bg-white p-5 shadow-sm">
            <h2 className="text-lg font-semibold text-foreground">最近历史事件</h2>
            <div className="mt-5 overflow-hidden rounded-lg border">
              <div className="grid grid-cols-[8rem_minmax(0,1fr)_9rem] bg-muted px-4 py-3 text-xs font-medium text-muted-foreground">
                <span>事件</span>
                <span>页面</span>
                <span>时间</span>
              </div>
              {summary.recentEvents.length ? summary.recentEvents.map((event) => (
                <div key={event.id} className="grid grid-cols-[8rem_minmax(0,1fr)_9rem] border-t px-4 py-3 text-sm">
                  <span className="font-medium text-foreground">{labelFor(event.eventName)}</span>
                  <span className="truncate text-muted-foreground">{event.page || "未记录页面"}</span>
                  <span className="text-muted-foreground">{formatDate(event.createdAt)}</span>
                </div>
              )) : (
                <div className="border-t px-4 py-6 text-sm text-muted-foreground">暂无事件</div>
              )}
            </div>
          </section>
        </>
      ) : null}
    </section>
  );
}

function MetricCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <article className="rounded-lg border bg-white p-5 shadow-sm">
      <div className="flex items-center gap-2 text-muted-foreground">
        {icon}
        <p className="text-sm font-medium">{label}</p>
      </div>
      <p className="mt-3 truncate text-2xl font-semibold tracking-normal text-foreground">{value}</p>
    </article>
  );
}

function RankPanel({ title, items, icon }: { title: string; items: CountItem[]; icon: React.ReactNode }) {
  return (
    <section className="rounded-lg border bg-white p-5 shadow-sm">
      <div className="flex items-center gap-2">
        <span className="text-primary">{icon}</span>
        <h2 className="text-lg font-semibold text-foreground">{title}</h2>
      </div>
      <div className="mt-5 space-y-3">
        {items.length ? items.map((item) => <StatLine key={item.name} label={labelFor(item.name)} value={item.count} />) : (
          <p className="text-sm text-muted-foreground">暂无数据</p>
        )}
      </div>
    </section>
  );
}

function StatLine({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-md border bg-background px-3 py-2 text-sm">
      <span className="truncate text-muted-foreground">{label}</span>
      <span className="font-semibold text-foreground">{value}</span>
    </div>
  );
}

function LoadingState() {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: 4 }, (_, index) => <div className="h-28 animate-pulse rounded-lg border bg-muted" key={index} />)}
    </div>
  );
}

function labelFor(value: string) {
  if (eventLabels[value]) {
    return eventLabels[value];
  }
  if (value.startsWith("/")) {
    return value;
  }
  return value || "未知";
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}
