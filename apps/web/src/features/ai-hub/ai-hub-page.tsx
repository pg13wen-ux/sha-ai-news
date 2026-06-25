"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, BrainCircuit, CheckCircle2, History, Loader2, Sparkles, Trash2 } from "lucide-react";

import { friendlyAiError } from "@/lib/ai-ui";
import { apiClient } from "@/lib/api-client";
import { formatHistoryTime } from "@/lib/ai-history";
import { useAuth } from "@/lib/auth-context";
import { cn } from "@/lib/utils";

type AiHubInput = {
  goal: string;
  category: string;
  targetAudience: string;
  budgetRange: string;
  preferredContentType: string;
};

type RecommendedAction = {
  title: string;
  description: string;
  targetPage: string;
  actionType: string;
};

type AiHubResponse = {
  summary: string;
  productDirection: string;
  contentPlan: string;
  recommendedActions: RecommendedAction[];
  riskTips: string[];
  nextSteps: string[];
  usage: Record<string, string | number>;
  mode: "mock" | "ai" | "fallback_mock";
  provider: string;
  model: string;
};

type AiHubRecord = {
  id: string;
  created_at: string;
  provider: string;
  model: string;
  mode: "mock" | "ai" | "fallback_mock";
  input_payload: AiHubInput;
  output_payload: AiHubResponse;
};

const categories = ["女装", "男装", "美妆", "家居", "零食", "母婴"];
const contentTypes = ["图文", "短视频", "图文+短视频"];

export function AiHubPage() {
  const { refreshUser } = useAuth();
  const [goal, setGoal] = useState("我想做小个子女装带货，帮我规划今天发什么");
  const [category, setCategory] = useState("女装");
  const [targetAudience, setTargetAudience] = useState("18-24 女生");
  const [budgetRange, setBudgetRange] = useState("79-159");
  const [preferredContentType, setPreferredContentType] = useState("图文");
  const [result, setResult] = useState<AiHubResponse | null>(null);
  const [history, setHistory] = useState<AiHubRecord[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    void loadHistory();
  }, []);

  const providerText = useMemo(() => {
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
  }, [result]);

  async function loadHistory() {
    const response = await apiClient.get<{ records: AiHubRecord[] }>("/api/ai-hub/history");
    setHistory(response.data.records);
  }

  async function generatePlan() {
    setIsLoading(true);
    setError("");
    try {
      const response = await apiClient.post<AiHubResponse>("/api/ai-hub/plan", buildPayload());
      setResult(response.data);
      await refreshUser();
      await loadHistory();
    } catch (requestError) {
      setError(friendlyAiError(requestError, "生成运营方案"));
    } finally {
      setIsLoading(false);
    }
  }

  async function deleteHistory(id: string) {
    await apiClient.delete(`/api/ai-hub/history/${id}`);
    await loadHistory();
  }

  function restoreHistory(record: AiHubRecord) {
    setGoal(record.input_payload.goal ?? "");
    setCategory(record.input_payload.category ?? "女装");
    setTargetAudience(record.input_payload.targetAudience ?? "");
    setBudgetRange(record.input_payload.budgetRange ?? "");
    setPreferredContentType(record.input_payload.preferredContentType ?? "图文");
    setResult(record.output_payload);
  }

  function buildPayload(): AiHubInput {
    return { goal, category, targetAudience, budgetRange, preferredContentType };
  }

  return (
    <section className="space-y-6">
      <div className="section-card lg:p-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-md bg-muted px-3 py-1 text-sm font-medium text-muted-foreground">
              <BrainCircuit className="h-4 w-4" />
              AI运营中枢
            </div>
            <h1 className="mt-4 text-2xl font-semibold tracking-normal text-foreground sm:text-3xl">AI运营中枢</h1>
            <p className="mt-3 text-sm leading-6 text-muted-foreground sm:text-base">
              用一句话规划选品、内容、仿写和投放准备。
            </p>
          </div>
          {providerText ? <span className="rounded-md border bg-background px-3 py-2 text-sm text-muted-foreground">{providerText}</span> : null}
        </div>
      </div>

      {error ? <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm leading-6 text-red-700">{error}</div> : null}

      <div className="grid gap-6 xl:grid-cols-[1fr_22rem]">
        <div className="space-y-6">
          <section className="section-card">
            <h2 className="text-lg font-semibold text-foreground">中枢输入</h2>
            <label className="mt-5 grid gap-2">
              <span className="text-sm font-medium text-foreground">自然语言需求</span>
              <textarea
                className="input min-h-28 resize-y py-3"
                onChange={(event) => setGoal(event.target.value)}
                placeholder="例如：我想做小个子女装带货，帮我规划今天发什么"
                value={goal}
              />
            </label>
            <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              <Field label="类目">
                <select className="input" onChange={(event) => setCategory(event.target.value)} value={category}>
                  {categories.map((item) => <option key={item}>{item}</option>)}
                </select>
              </Field>
              <Field label="目标人群">
                <input className="input" onChange={(event) => setTargetAudience(event.target.value)} value={targetAudience} />
              </Field>
              <Field label="预算/价格带">
                <input className="input" onChange={(event) => setBudgetRange(event.target.value)} value={budgetRange} />
              </Field>
              <Field label="偏好内容形式">
                <select className="input" onChange={(event) => setPreferredContentType(event.target.value)} value={preferredContentType}>
                  {contentTypes.map((item) => <option key={item}>{item}</option>)}
                </select>
              </Field>
            </div>
            <button
              className="mt-5 primary-button h-11 w-full disabled:cursor-not-allowed disabled:opacity-70"
              disabled={isLoading}
              onClick={generatePlan}
              type="button"
            >
              {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              生成运营方案
            </button>
          </section>

          {result ? <PlanResult result={result} /> : null}
        </div>

        <aside className="section-card p-5 xl:sticky xl:top-20 xl:self-start">
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-semibold text-foreground">历史方案</h2>
          </div>
          <div className="mt-4 space-y-3">
            {history.length ? history.map((record) => (
              <article key={record.id} className="rounded-lg border bg-background p-3">
                <button className="block w-full text-left" onClick={() => restoreHistory(record)} type="button">
                  <span className="rounded-md bg-white px-2 py-1 text-xs font-medium text-muted-foreground ring-1 ring-border">
                    {record.provider}
                  </span>
                  <h3 className="mt-2 line-clamp-2 text-sm font-semibold text-foreground">{record.input_payload.goal}</h3>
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

function PlanResult({ result }: { result: AiHubResponse }) {
  return (
    <section className="space-y-6">
      <div className="grid gap-4 lg:grid-cols-3">
        <InfoCard title="运营总结" content={result.summary} />
        <InfoCard title="选品方向" content={result.productDirection} />
        <InfoCard title="内容计划" content={result.contentPlan} />
      </div>

      <section className="section-card">
        <h2 className="text-lg font-semibold text-foreground">推荐操作</h2>
        <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {result.recommendedActions.map((action, index) => (
            <article key={`${action.title}-${action.targetPage}`} className="rounded-xl border border-slate-200 bg-slate-50/80 p-4">
              <div className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-r from-indigo-500 to-cyan-500 text-sm font-bold text-white">
                  {index + 1}
                </span>
                <h3 className="text-base font-semibold text-foreground">{action.title}</h3>
              </div>
              <p className="mt-2 min-h-12 text-sm leading-6 text-muted-foreground">{action.description}</p>
              <Link
                className="primary-button mt-4 h-9 px-3"
                href={action.targetPage}
              >
                前往执行
                <ArrowRight className="h-4 w-4" />
              </Link>
            </article>
          ))}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <ListBlock title="风险提示" items={result.riskTips} muted />
        <ListBlock title="下一步执行清单" items={result.nextSteps} />
      </div>
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="grid gap-2">
      <span className="text-sm font-medium text-foreground">{label}</span>
      {children}
    </label>
  );
}

function InfoCard({ title, content }: { title: string; content: string }) {
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-sm font-semibold text-foreground">{title}</h2>
      <p className="mt-3 text-sm leading-6 text-muted-foreground">{content || "暂无内容"}</p>
    </article>
  );
}

function ListBlock({ title, items, muted = false }: { title: string; items: string[]; muted?: boolean }) {
  const safeItems = items?.length ? items : ["暂无内容"];

  return (
    <section className={cn("section-card", muted && "border-amber-200 bg-amber-50")}>
      <h2 className="text-lg font-semibold text-foreground">{title}</h2>
      <ul className="mt-4 space-y-3">
        {safeItems.map((item) => (
          <li key={item} className={cn("flex items-start gap-2 text-sm leading-6", muted ? "text-amber-700" : "text-muted-foreground")}>
            <CheckCircle2 className={cn("mt-1 h-4 w-4 shrink-0", muted ? "text-amber-600" : "text-emerald-600")} />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
