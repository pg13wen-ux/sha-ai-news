"use client";

import { useEffect, useMemo, useState } from "react";
import { BarChart3, ClipboardList, Loader2, Save, Trash2 } from "lucide-react";

import { apiClient } from "@/lib/api-client";
import { friendlyAiError } from "@/lib/ai-ui";
import { cn } from "@/lib/utils";

type FeedbackModule = "内容工厂" | "AI仿写" | "爆款拆解" | "搭配助手" | "AI提示词";
type UsableStatus = "是" | "否" | "需修改";
type IssueType = "太AI" | "太长" | "不像抖音" | "CTA太硬" | "服饰不专业" | "拆解太空" | "提示词不可用" | "其他";

type FeedbackRecord = {
  id: string;
  userId: string;
  module: FeedbackModule;
  inputText: string;
  outputSummary: string;
  score: number;
  usableStatus: UsableStatus;
  issueType: IssueType;
  suggestion: string;
  createdAt: string;
};

type FeedbackPayload = {
  module: FeedbackModule;
  inputText: string;
  outputSummary: string;
  score: number;
  usableStatus: UsableStatus;
  issueType: IssueType;
  suggestion: string;
};

const modules: FeedbackModule[] = ["内容工厂", "AI仿写", "爆款拆解", "搭配助手", "AI提示词"];
const usableStatuses: UsableStatus[] = ["是", "否", "需修改"];
const issueTypes: IssueType[] = ["太AI", "太长", "不像抖音", "CTA太硬", "服饰不专业", "拆解太空", "提示词不可用", "其他"];

const initialForm: FeedbackPayload = {
  module: "内容工厂",
  inputText: "",
  outputSummary: "",
  score: 7,
  usableStatus: "需修改",
  issueType: "太AI",
  suggestion: "",
};

export function FeedbackLabPage() {
  const [form, setForm] = useState<FeedbackPayload>(initialForm);
  const [records, setRecords] = useState<FeedbackRecord[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const stats = useMemo(() => buildStats(records), [records]);

  useEffect(() => {
    void loadFeedback();
  }, []);

  async function loadFeedback() {
    setIsLoading(true);
    try {
      const response = await apiClient.get<{ records: FeedbackRecord[] }>("/api/feedback?limit=50");
      setRecords(response.data.records);
    } catch (err) {
      setError(friendlyAiError(err, "反馈记录读取"));
    } finally {
      setIsLoading(false);
    }
  }

  async function saveFeedback() {
    setIsSaving(true);
    setError("");
    setMessage("");

    try {
      await apiClient.post<FeedbackRecord>("/api/feedback", form);
      setForm(initialForm);
      setMessage("反馈已保存");
      await loadFeedback();
    } catch (err) {
      setError(friendlyAiError(err, "反馈保存"));
    } finally {
      setIsSaving(false);
    }
  }

  async function deleteFeedback(id: string) {
    setError("");
    try {
      await apiClient.delete(`/api/feedback/${id}`);
      await loadFeedback();
    } catch (err) {
      setError(friendlyAiError(err, "反馈删除"));
    }
  }

  return (
    <section className="space-y-6">
      <div className="rounded-lg border bg-white p-6 shadow-sm lg:p-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-sm font-medium text-muted-foreground">本地试用记录</p>
            <h1 className="mt-2 text-2xl font-semibold tracking-normal text-foreground sm:text-3xl">自测反馈</h1>
            <p className="mt-3 text-sm leading-6 text-muted-foreground sm:text-base">
              记录输出质量、问题类型和下一步改进建议，只用于本地内部试用。
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <StatCard label="平均评分" value={stats.averageScore ? stats.averageScore.toFixed(1) : "-"} />
            <StatCard label="反馈总数" value={String(records.length)} />
            <StatCard label="可直接用" value={String(records.filter((item) => item.usableStatus === "是").length)} />
          </div>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
        <Panel title="记录测试反馈" description="把一次真实试用的输入、输出和判断记录下来。">
          {error ? <Notice tone="red" text={error} /> : null}
          {message ? <Notice tone="green" text={message} /> : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="功能模块">
              <select className="input" value={form.module} onChange={(event) => setFormValue("module", event.target.value as FeedbackModule)}>
                {modules.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </Field>
            <Field label="质量评分">
              <input
                className="input"
                max={10}
                min={1}
                type="number"
                value={form.score}
                onChange={(event) => setFormValue("score", clampScore(Number(event.target.value)))}
              />
            </Field>
          </div>

          <Field label="输入内容">
            <textarea className="input min-h-28 resize-none py-3" value={form.inputText} onChange={(event) => setFormValue("inputText", event.target.value)} />
          </Field>
          <Field label="AI输出摘要">
            <textarea className="input min-h-28 resize-none py-3" value={form.outputSummary} onChange={(event) => setFormValue("outputSummary", event.target.value)} />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="是否可直接使用">
              <Segmented options={usableStatuses} value={form.usableStatus} onChange={(value) => setFormValue("usableStatus", value as UsableStatus)} />
            </Field>
            <Field label="问题类型">
              <select className="input" value={form.issueType} onChange={(event) => setFormValue("issueType", event.target.value as IssueType)}>
                {issueTypes.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </Field>
          </div>

          <Field label="改进建议">
            <textarea className="input min-h-28 resize-none py-3" value={form.suggestion} onChange={(event) => setFormValue("suggestion", event.target.value)} />
          </Field>

          <button
            className="primary-button w-full disabled:cursor-not-allowed disabled:opacity-70"
            disabled={isSaving || !canSubmit(form)}
            onClick={saveFeedback}
            type="button"
          >
            {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {isSaving ? "保存中..." : "保存反馈"}
          </button>
        </Panel>

        <div className="space-y-6">
          <Panel title="统计概览" description="快速看哪些模块和问题更集中。">
            <div className="grid gap-4 md:grid-cols-2">
              <StatsList title="各模块反馈数量" items={stats.moduleCounts} />
              <StatsList title="问题类型统计" items={stats.issueCounts} />
            </div>
          </Panel>

          <Panel title="最近反馈列表" description="默认显示当前用户最近 50 条反馈。">
            {isLoading ? (
              <div className="flex min-h-48 items-center justify-center rounded-lg border bg-muted/30 text-sm text-muted-foreground">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                正在读取反馈
              </div>
            ) : records.length ? (
              <div className="space-y-3">
                {records.map((record) => (
                  <article key={record.id} className="rounded-lg border bg-background p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-primary px-2 py-1 text-xs font-medium text-primary-foreground">{record.module}</span>
                          <span className="rounded-md bg-white px-2 py-1 text-xs font-medium text-muted-foreground">{record.issueType}</span>
                          <span className="rounded-md bg-white px-2 py-1 text-xs font-medium text-muted-foreground">评分 {record.score}/10</span>
                        </div>
                        <p className="mt-3 text-sm leading-6 text-foreground">{record.outputSummary}</p>
                        <p className="mt-2 text-sm leading-6 text-muted-foreground">{record.suggestion}</p>
                        <p className="mt-3 text-xs text-muted-foreground">{formatTime(record.createdAt)} · 可用性：{record.usableStatus}</p>
                      </div>
                      <button
                        className="danger-button h-9 min-h-9 w-9 px-0"
                        onClick={() => deleteFeedback(record.id)}
                        title="删除"
                        type="button"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="rounded-lg border border-dashed bg-muted/30 p-4 text-sm leading-6 text-muted-foreground">
                暂无反馈
              </div>
            )}
          </Panel>
        </div>
      </div>
    </section>
  );

  function setFormValue<TKey extends keyof FeedbackPayload>(key: TKey, value: FeedbackPayload[TKey]) {
    setForm((current) => ({ ...current, [key]: value }));
  }
}

function Panel({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border bg-white p-5 shadow-sm">
      <div>
        <h2 className="flex items-center gap-2 text-lg font-semibold text-foreground">
          <ClipboardList className="h-5 w-5 text-muted-foreground" />
          {title}
        </h2>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">{description}</p>
      </div>
      <div className="mt-5 space-y-4">{children}</div>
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

function Segmented({ options, value, onChange }: { options: string[]; value: string; onChange: (value: string) => void }) {
  return (
    <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1">
      {options.map((option) => (
        <button
          key={option}
          className={cn(
            "h-9 rounded-md px-3 text-sm font-medium transition-colors",
            value === option ? "bg-white text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
          )}
          onClick={() => onChange(option)}
          type="button"
        >
          {option}
        </button>
      ))}
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-32 rounded-lg border bg-background p-4">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-2 text-xl font-semibold text-foreground">{value}</p>
    </div>
  );
}

function StatsList({ title, items }: { title: string; items: { label: string; value: number }[] }) {
  return (
    <div className="rounded-lg border bg-background p-4">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
        <BarChart3 className="h-4 w-4 text-muted-foreground" />
        {title}
      </h3>
      <div className="mt-3 space-y-2">
        {items.length ? items.map((item) => (
          <div key={item.label} className="flex items-center justify-between gap-3 rounded-md bg-white px-3 py-2 text-sm">
            <span className="text-muted-foreground">{item.label}</span>
            <span className="font-semibold text-foreground">{item.value}</span>
          </div>
        )) : (
          <p className="text-sm text-muted-foreground">暂无数据</p>
        )}
      </div>
    </div>
  );
}

function Notice({ tone, text }: { tone: "red" | "green"; text: string }) {
  return (
    <div className={cn("rounded-lg border p-4 text-sm leading-6", tone === "red" ? "border-red-200 bg-red-50 text-red-700" : "border-emerald-200 bg-emerald-50 text-emerald-800")}>
      {text}
    </div>
  );
}

function buildStats(records: FeedbackRecord[]) {
  const averageScore = records.length ? records.reduce((sum, item) => sum + item.score, 0) / records.length : 0;
  return {
    averageScore,
    moduleCounts: countBy(records, (item) => item.module),
    issueCounts: countBy(records, (item) => item.issueType),
  };
}

function countBy(records: FeedbackRecord[], selector: (record: FeedbackRecord) => string) {
  const counts = new Map<string, number>();
  records.forEach((record) => counts.set(selector(record), (counts.get(selector(record)) ?? 0) + 1));
  return Array.from(counts.entries())
    .map(([label, value]) => ({ label, value }))
    .sort((left, right) => right.value - left.value);
}

function clampScore(value: number) {
  if (Number.isNaN(value)) {
    return 1;
  }
  return Math.max(1, Math.min(10, value));
}

function canSubmit(form: FeedbackPayload) {
  return Boolean(form.inputText.trim() && form.outputSummary.trim() && form.suggestion.trim());
}

function formatTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "刚刚";
  }
  return date.toLocaleString("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}
