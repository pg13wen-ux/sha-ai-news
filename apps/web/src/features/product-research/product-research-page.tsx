"use client";

import { useEffect, useMemo, useState } from "react";
import { Archive, BarChart3, Boxes, History, Loader2, Search, Sparkles, Trash2, TrendingUp } from "lucide-react";

import { friendlyAiError } from "@/lib/ai-ui";
import { apiClient } from "@/lib/api-client";
import { createAsset } from "@/lib/assets";
import { formatHistoryTime } from "@/lib/ai-history";
import { useAuth } from "@/lib/auth-context";
import { cn } from "@/lib/utils";

type ProductRecommendation = {
  productName: string;
  recommendationReason: string;
  targetCustomers: string;
  suggestedPriceRange: string;
  contentDirection: string;
  riskReminder: string;
};

type ProductAnalysis = {
  coreSellingPoints: string[];
  suitableAudience: string;
  contentPlaybook: string[];
  potentialHooks: string[];
  differentiationAdvice: string[];
  riskTips: string[];
};

type RecommendInput = {
  category: string;
  shopPositioning: string;
  targetAudience: string;
  priceRange: string;
};

type AnalyzeInput = {
  source: string;
};

type RecommendResponse = {
  recommendations: ProductRecommendation[];
  usage: Record<string, string | number>;
  mode: "mock" | "ai" | "fallback_mock";
  provider: string;
  model: string;
};

type AnalyzeResponse = {
  analysis: ProductAnalysis;
  usage: Record<string, string | number>;
  mode: "mock" | "ai" | "fallback_mock";
  provider: string;
  model: string;
};

type ProductResearchOutput = RecommendResponse | AnalyzeResponse;
type ProductResearchInput = RecommendInput | AnalyzeInput;
type ProductResearchRecord = {
  id: string;
  created_at: string;
  provider: string;
  model: string;
  mode: "recommend" | "analyze";
  user_id?: string;
  input_payload: ProductResearchInput;
  output_payload: ProductResearchOutput;
};

type ProductResearchHistoryResponse = {
  records: ProductResearchRecord[];
};

const categories = ["女装", "男装", "美妆", "家居", "零食", "母婴"];
const priceRanges = ["39-79", "79-159", "159+"];

const hotProducts = [
  { name: "高腰阔腿裤", category: "女装", heat: 92, recommendation: "高", fit: "图文/短视频" },
  { name: "冰感防晒衣", category: "女装", heat: 89, recommendation: "高", fit: "短视频" },
  { name: "厨房收纳盒", category: "家居", heat: 86, recommendation: "中高", fit: "图文" },
  { name: "控油粉底液", category: "美妆", heat: 84, recommendation: "中高", fit: "测评" },
  { name: "Clean Fit 短袖", category: "男装", heat: 81, recommendation: "中高", fit: "穿搭" },
];

export function ProductResearchPage() {
  const { refreshUser } = useAuth();
  const [category, setCategory] = useState("女装");
  const [shopPositioning, setShopPositioning] = useState("小个子通勤女装");
  const [targetAudience, setTargetAudience] = useState("18-24 女生");
  const [priceRange, setPriceRange] = useState("79-159");
  const [source, setSource] = useState("高腰阔腿裤，主打显腿长、遮胯、通勤日常都能穿，适合小个子女生。");
  const [recommendResult, setRecommendResult] = useState<RecommendResponse | null>(null);
  const [analysisResult, setAnalysisResult] = useState<AnalyzeResponse | null>(null);
  const [history, setHistory] = useState<ProductResearchRecord[]>([]);
  const [isRecommending, setIsRecommending] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [assetMessage, setAssetMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    void loadHistory();
  }, []);

  const activeProvider = useMemo(() => {
    const result = recommendResult ?? analysisResult;
    if (!result) {
      return "";
    }
    if (result.mode === "fallback_mock") {
      return "当前为备用生成结果";
    }
    if (result.mode === "ai") {
      return `由 ${result.provider === "deepseek" ? "DeepSeek" : result.provider} 生成`;
    }
    return "当前为示例结果";
  }, [analysisResult, recommendResult]);

  async function loadHistory() {
    const response = await apiClient.get<ProductResearchHistoryResponse>("/api/product-research/history");
    setHistory(response.data.records);
  }

  async function generateRecommendations() {
    setIsRecommending(true);
    setError("");
    try {
      const response = await apiClient.post<RecommendResponse>("/api/product-research/recommend", {
        category,
        shopPositioning,
        targetAudience,
        priceRange,
      });
      setRecommendResult(response.data);
      setAnalysisResult(null);
      await refreshUser();
      await loadHistory();
    } catch (requestError) {
      setError(friendlyAiError(requestError, "生成选品建议"));
    } finally {
      setIsRecommending(false);
    }
  }

  async function analyzeCompetitor() {
    setIsAnalyzing(true);
    setError("");
    try {
      const response = await apiClient.post<AnalyzeResponse>("/api/product-research/analyze", { source });
      setAnalysisResult(response.data);
      setRecommendResult(null);
      await refreshUser();
      await loadHistory();
    } catch (requestError) {
      setError(friendlyAiError(requestError, "分析竞品"));
    } finally {
      setIsAnalyzing(false);
    }
  }

  async function deleteHistory(id: string) {
    await apiClient.delete(`/api/product-research/history/${id}`);
    await loadHistory();
  }

  async function saveCurrentResultToAsset() {
    const result = recommendResult ?? analysisResult;
    if (!result) {
      return;
    }

    try {
      await createAsset({
        title: recommendResult?.recommendations[0]?.productName || "竞品分析结果",
        assetType: "product_research",
        category,
        tags: [recommendResult ? "AI选品" : "竞品分析", priceRange],
        source: "选品中心",
        contentPayload: { recommendResult, analysisResult, category, shopPositioning, targetAudience, priceRange, source },
        summary: recommendResult?.recommendations[0]?.recommendationReason || analysisResult?.analysis.suitableAudience || "选品中心结果",
      });
      setAssetMessage("已保存到素材库");
    } catch (saveError) {
      setError(friendlyAiError(saveError, "保存到素材库"));
    }
  }

  function restoreHistory(record: ProductResearchRecord) {
    if (record.mode === "recommend" && "recommendations" in record.output_payload) {
      const input = record.input_payload as RecommendInput;
      setCategory(input.category || "女装");
      setShopPositioning(input.shopPositioning || "");
      setTargetAudience(input.targetAudience || "");
      setPriceRange(input.priceRange || "79-159");
      setRecommendResult(record.output_payload as RecommendResponse);
      setAnalysisResult(null);
    }
    if (record.mode === "analyze" && "analysis" in record.output_payload) {
      const input = record.input_payload as AnalyzeInput;
      setSource(input.source || "");
      setAnalysisResult(record.output_payload as AnalyzeResponse);
      setRecommendResult(null);
    }
  }

  return (
    <section className="space-y-6">
      <div className="section-card lg:p-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-md bg-muted px-3 py-1 text-sm font-medium text-muted-foreground">
              <Boxes className="h-4 w-4" />
              选品中心 MVP
            </div>
            <h1 className="mt-4 text-2xl font-semibold tracking-normal text-foreground sm:text-3xl">选品中心</h1>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-muted-foreground sm:text-base">
              先用 AI + 手动输入 + mock 热门榜单跑通选品判断，不接抖音官方 API、不做爬虫、不使用第三方数据源。
            </p>
          </div>
          {activeProvider ? <span className="rounded-md border bg-background px-3 py-2 text-sm text-muted-foreground">{activeProvider}</span> : null}
        </div>
      </div>

      {error ? <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm leading-6 text-red-700">{error}</div> : null}
      {assetMessage ? <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm leading-6 text-emerald-800">{assetMessage}</div> : null}

      <div className="grid gap-6 xl:grid-cols-[1fr_22rem]">
        <div className="space-y-6">
          <section className="section-card">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              <h2 className="text-lg font-semibold text-foreground">AI选品建议</h2>
            </div>
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              <Field label="类目">
                <select className="input" onChange={(event) => setCategory(event.target.value)} value={category}>
                  {categories.map((item) => <option key={item}>{item}</option>)}
                </select>
              </Field>
              <Field label="价格带">
                <select className="input" onChange={(event) => setPriceRange(event.target.value)} value={priceRange}>
                  {priceRanges.map((item) => <option key={item}>{item}</option>)}
                </select>
              </Field>
              <Field label="店铺定位">
                <input className="input" onChange={(event) => setShopPositioning(event.target.value)} value={shopPositioning} />
              </Field>
              <Field label="目标人群">
                <input className="input" onChange={(event) => setTargetAudience(event.target.value)} value={targetAudience} />
              </Field>
            </div>
            <button
              className="mt-5 primary-button h-11 w-full disabled:cursor-not-allowed disabled:opacity-70"
              disabled={isRecommending}
              onClick={generateRecommendations}
              type="button"
            >
              {isRecommending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              生成选品建议
            </button>
          </section>

          <section className="section-card">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-primary" />
              <h2 className="text-lg font-semibold text-foreground">爆品榜</h2>
            </div>
            <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {hotProducts.map((item) => (
                <article key={item.name} className="rounded-lg border bg-background p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="rounded-md bg-white px-2 py-1 text-xs font-medium text-muted-foreground ring-1 ring-border">{item.category}</span>
                      <h3 className="mt-3 text-base font-semibold text-foreground">{item.name}</h3>
                    </div>
                    <span className="text-lg font-semibold text-foreground">{item.heat}</span>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                    <Stat label="推荐指数" value={item.recommendation} />
                    <Stat label="内容适配度" value={item.fit} />
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section className="section-card">
            <div className="flex items-center gap-2">
              <Search className="h-5 w-5 text-primary" />
              <h2 className="text-lg font-semibold text-foreground">竞品链接分析</h2>
            </div>
            <Field className="mt-5" label="抖音商品链接或商品描述文本">
              <textarea className="input min-h-28 resize-y py-3" onChange={(event) => setSource(event.target.value)} value={source} />
            </Field>
            <button
              className="mt-5 primary-button h-11 w-full disabled:cursor-not-allowed disabled:opacity-70"
              disabled={isAnalyzing}
              onClick={analyzeCompetitor}
              type="button"
            >
              {isAnalyzing ? <Loader2 className="h-4 w-4 animate-spin" /> : <BarChart3 className="h-4 w-4" />}
              分析竞品
            </button>
          </section>

          <ResultPanel recommendResult={recommendResult} analysisResult={analysisResult} onSaveAsset={saveCurrentResultToAsset} />
        </div>

        <aside className="section-card p-5 xl:sticky xl:top-20 xl:self-start">
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-semibold text-foreground">历史记录</h2>
          </div>
          <div className="mt-4 space-y-3">
            {history.length ? history.map((record) => (
              <article key={record.id} className="rounded-lg border bg-background p-3">
                <button className="block w-full text-left" onClick={() => restoreHistory(record)} type="button">
                  <span className="rounded-md bg-white px-2 py-1 text-xs font-medium text-muted-foreground ring-1 ring-border">
                    {record.mode === "recommend" ? "AI选品" : "竞品分析"}
                  </span>
                  <h3 className="mt-2 line-clamp-2 text-sm font-semibold text-foreground">{historyTitle(record)}</h3>
                  <p className="mt-1 text-xs text-muted-foreground">{formatHistoryTime(record.created_at)}</p>
                </button>
                <button
                  className="mt-3 inline-flex h-8 items-center gap-1 rounded-md border bg-white px-2 text-xs text-muted-foreground hover:bg-muted"
                  onClick={() => deleteHistory(record.id)}
                  type="button"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  删除
                </button>
              </article>
            )) : (
              <p className="rounded-lg border bg-background p-4 text-sm text-muted-foreground">暂无历史</p>
            )}
          </div>
        </aside>
      </div>
    </section>
  );
}

function ResultPanel({
  recommendResult,
  analysisResult,
  onSaveAsset,
}: {
  recommendResult: RecommendResponse | null;
  analysisResult: AnalyzeResponse | null;
  onSaveAsset: () => void;
}) {
  if (recommendResult) {
    return (
      <section className="section-card">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-lg font-semibold text-foreground">选品建议结果</h2>
          <button className="secondary-button h-9 px-3" onClick={onSaveAsset} type="button">
            <Archive className="h-4 w-4" />
            保存到素材库
          </button>
        </div>
        <div className="mt-5 grid gap-4 lg:grid-cols-2">
          {recommendResult.recommendations.map((item) => (
            <article key={item.productName} className="rounded-xl border border-slate-200 bg-slate-50/80 p-5">
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-base font-semibold text-foreground">{item.productName}</h3>
                <span className="status-badge">选品报告</span>
              </div>
              <Info title="推荐理由" content={item.recommendationReason} />
              <Info title="目标客群" content={item.targetCustomers} />
              <Info title="建议价格带" content={item.suggestedPriceRange} />
              <Info title="内容方向建议" content={item.contentDirection} />
              <Info title="风险提醒" content={item.riskReminder} muted />
            </article>
          ))}
        </div>
      </section>
    );
  }

  if (analysisResult) {
    const analysis = analysisResult.analysis;
    return (
      <section className="section-card">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-lg font-semibold text-foreground">竞品分析结果</h2>
          <button className="secondary-button h-9 px-3" onClick={onSaveAsset} type="button">
            <Archive className="h-4 w-4" />
            保存到素材库
          </button>
        </div>
        <div className="mt-5 grid gap-4 lg:grid-cols-2">
          <ListBlock title="核心卖点" items={analysis.coreSellingPoints} />
          <Info title="适合人群" content={analysis.suitableAudience} />
          <ListBlock title="内容打法" items={analysis.contentPlaybook} />
          <ListBlock title="可能爆点" items={analysis.potentialHooks} />
          <ListBlock title="差异化建议" items={analysis.differentiationAdvice} />
          <ListBlock title="风险提示" items={analysis.riskTips} muted />
        </div>
      </section>
    );
  }

  return null;
}

function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={cn("grid gap-2", className)}>
      <span className="text-sm font-medium text-foreground">{label}</span>
      {children}
    </label>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-muted-foreground">{label}</p>
      <p className="mt-1 font-semibold text-foreground">{value}</p>
    </div>
  );
}

function Info({ title, content, muted = false }: { title: string; content: string; muted?: boolean }) {
  return (
    <div className={cn("mt-3 rounded-lg border p-3", muted ? "border-amber-200 bg-amber-50" : "border-slate-200 bg-white")}>
      <p className="text-xs font-medium text-muted-foreground">{title}</p>
      <p className={cn("mt-1 text-sm leading-6", muted ? "text-amber-700" : "text-foreground")}>{content || "暂无内容"}</p>
    </div>
  );
}

function ListBlock({ title, items, muted = false }: { title: string; items: string[]; muted?: boolean }) {
  const safeItems = items?.length ? items : ["暂无内容"];

  return (
    <article className="rounded-lg border bg-background p-4">
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      <ul className="mt-3 space-y-2">
        {safeItems.map((item) => (
          <li key={item} className={cn("text-sm leading-6", muted ? "text-amber-700" : "text-muted-foreground")}>
            {item}
          </li>
        ))}
      </ul>
    </article>
  );
}

function historyTitle(record: ProductResearchRecord) {
  if (record.mode === "recommend" && "recommendations" in record.output_payload) {
    return record.output_payload.recommendations?.[0]?.productName || "AI选品建议";
  }
  if (record.mode === "analyze" && "source" in record.input_payload) {
    return record.input_payload.source || "竞品分析";
  }
  return "选品记录";
}
