"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Archive,
  ClipboardCopy,
  Clock3,
  FileText,
  History,
  Layers3,
  Loader2,
  PlusCircle,
  RefreshCw,
  Save,
  Sparkles,
  Wand2,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { COPY_FAILURE_MESSAGE, COPY_SUCCESS_MESSAGE, UPCOMING_FEATURE_MESSAGE, useActionFeedback } from "@/lib/action-feedback";
import { apiClient } from "@/lib/api-client";
import { AiHistoryRecord, AiHistoryResponse, formatHistoryTime } from "@/lib/ai-history";
import { aiStatusLabel, friendlyAiError, safeList, safeText } from "@/lib/ai-ui";
import { createAsset } from "@/lib/assets";
import { useAuth } from "@/lib/auth-context";
import { copyToClipboard, formatCopySections } from "@/lib/clipboard";

import data from "./rewrite-data.json";
import { shouldShowRewriteFashionOptions } from "./rewrite-rules.mjs";

type InputMode = "paste" | "history" | "manual";
type ContentType = "imageText" | "video";
type RewriteGeneratedItem = {
  title: string;
  coverTitle?: string | null;
  pages?: string[] | null;
  hook?: string | null;
  shots?: string[] | null;
  voiceover?: string | null;
  subtitles?: string[] | null;
  cta: string;
  differences: string[];
  complianceTips: string[];
};
type RewriteGenerateResponse = {
  generatedItems: RewriteGeneratedItem[];
  usage: Record<string, number | string>;
  mode: "mock" | "ai" | "fallback_mock";
  provider: string;
  model: string;
};
type RewriteGenerateInput = {
  originalTitle: string;
  originalStructure: string;
  targetProduct: string;
  targetCategory: string;
  targetAudience: string;
  rewriteMode: string;
  contentType: "article" | "video";
  rewriteStrength: string;
  style: string;
  scene: string;
  persona: string;
};
type RewriteHistoryRecord = AiHistoryRecord<RewriteGenerateInput, RewriteGenerateResponse>;

const categoryOptions = ["女装", "男装", "美妆", "家居", "数码"];
const contentTypeLabels = {
  imageText: "图文",
  video: "短视频脚本",
};

const initialImageTextResult: RewriteGeneratedItem = {
  title: data.mockResults.imageText.coverTitle,
  coverTitle: data.mockResults.imageText.coverTitle,
  pages: data.mockResults.imageText.pages,
  cta: data.mockResults.imageText.cta,
  differences: data.mockResults.imageText.differences,
  complianceTips: [data.mockResults.imageText.compliance],
};

const initialVideoResult: RewriteGeneratedItem = {
  title: data.mockResults.video.hook,
  hook: data.mockResults.video.hook,
  shots: data.mockResults.video.shots,
  voiceover: data.mockResults.video.voiceover,
  subtitles: data.mockResults.video.subtitles,
  cta: data.mockResults.video.cta,
  differences: data.mockResults.video.differences,
  complianceTips: [data.mockResults.video.compliance],
};

export function RewritePage() {
  const { refreshUser } = useAuth();
  const [inputMode, setInputMode] = useState<InputMode>("paste");
  const [title, setTitle] = useState("小个子阔腿裤爆款图文");
  const [sourceStructure, setSourceStructure] = useState("痛点开场 -> 错误示范 -> 商品解决方案 -> 身材适配 -> 收藏 CTA");
  const [targetProduct, setTargetProduct] = useState("女装高腰阔腿裤");
  const [targetCategory, setTargetCategory] = useState("女装");
  const [targetAudience, setTargetAudience] = useState("小个子女生、通勤上班族");
  const [rewriteMode, setRewriteMode] = useState(data.rewriteModes[0]);
  const [contentType, setContentType] = useState<ContentType>("imageText");
  const [fashionStyle, setFashionStyle] = useState("小个子");
  const [scene, setScene] = useState("通勤");
  const [persona, setPersona] = useState("穿搭博主");
  const [strength, setStrength] = useState("中度");
  const [isRewriting, setIsRewriting] = useState(false);
  const [resultType, setResultType] = useState<ContentType>("imageText");
  const [generatedItem, setGeneratedItem] = useState<RewriteGeneratedItem>(initialImageTextResult);
  const [generationMode, setGenerationMode] = useState<RewriteGenerateResponse["mode"]>("mock");
  const [provider, setProvider] = useState("mock");
  const [rewriteError, setRewriteError] = useState("");
  const [activeHistoryId, setActiveHistoryId] = useState("");
  const [historyRecords, setHistoryRecords] = useState<RewriteHistoryRecord[]>([]);
  const [rewriteVersion, setRewriteVersion] = useState(1);
  const copyFeedback = useActionFeedback("复制结果");
  const batchFeedback = useActionFeedback("加入批量任务");
  const assetFeedback = useActionFeedback("保存到素材库");

  const showFashionOptions = shouldShowRewriteFashionOptions(targetCategory);

  useEffect(() => {
    void loadHistoryRecords();
  }, []);

  async function loadHistoryRecords() {
    try {
      const response = await apiClient.get<AiHistoryResponse<RewriteGenerateInput, RewriteGenerateResponse>>("/api/rewrite/history");
      setHistoryRecords(response.data.records);
    } catch {
      setHistoryRecords([]);
    }
  }

  async function startRewrite() {
    setIsRewriting(true);
    setRewriteError("");

    try {
      const response = await apiClient.post<RewriteGenerateResponse>("/api/rewrite/generate", {
        originalTitle: title,
        originalStructure: sourceStructure,
        targetProduct,
        targetCategory,
        targetAudience,
        rewriteMode,
        contentType: contentType === "imageText" ? "article" : "video",
        rewriteStrength: strength,
        style: fashionStyle,
        scene,
        persona,
      });

      const nextItem = response.data.generatedItems?.[0];
      if (!nextItem) {
        throw new Error("empty_rewrite_result");
      }

      setResultType(contentType);
      setGeneratedItem(nextItem);
      setGenerationMode(response.data.mode);
      setProvider(response.data.provider);
      setActiveHistoryId("");
      setIsRewriting(false);
      setRewriteVersion((current) => current + 1);
      await refreshUser();
      await loadHistoryRecords();
    } catch (error) {
      setRewriteError(friendlyAiError(error, "仿写"));
      setIsRewriting(false);
    }
  }

  function loadHistory(historyId: string) {
    const record = historyRecords.find((historyItem) => historyItem.id === historyId);

    if (record) {
      const nextType = record.input_payload.contentType === "video" ? "video" : "imageText";
      const nextItem = record.output_payload.generatedItems?.[0];

      setActiveHistoryId(record.id);
      setTitle(record.input_payload.originalTitle ?? "");
      setSourceStructure(record.input_payload.originalStructure ?? "");
      setTargetProduct(record.input_payload.targetProduct ?? "");
      setTargetCategory(record.input_payload.targetCategory ?? "女装");
      setTargetAudience(record.input_payload.targetAudience ?? "");
      setRewriteMode(record.input_payload.rewriteMode ?? data.rewriteModes[0]);
      setContentType(nextType);
      setResultType(nextType);
      setStrength(record.input_payload.rewriteStrength ?? "中度");
      setFashionStyle(record.input_payload.style ?? "小个子");
      setScene(record.input_payload.scene ?? "通勤");
      setPersona(record.input_payload.persona ?? "穿搭博主");
      setGeneratedItem(nextItem ?? (nextType === "imageText" ? initialImageTextResult : initialVideoResult));
      setGenerationMode(record.mode);
      setProvider(record.provider);
      setRewriteError("");
      setRewriteVersion((current) => current + 1);
      return;
    }

    return;
  }

  async function copyCurrentResult() {
    const copied = await copyToClipboard(formatRewriteItem(generatedItem, resultType));
    copyFeedback.showFeedback(copied ? COPY_SUCCESS_MESSAGE : COPY_FAILURE_MESSAGE);
  }

  function showBatchUpcoming() {
    batchFeedback.showFeedback(UPCOMING_FEATURE_MESSAGE);
  }

  async function saveCurrentResultToAsset() {
    try {
      await createAsset({
        title: generatedItem.title || `${targetProduct}仿写结果`,
        assetType: "rewrite",
        category: targetCategory,
        tags: [contentTypeLabels[resultType], rewriteMode, strength],
        source: "AI仿写",
        contentPayload: { generatedItem, targetProduct, targetCategory, targetAudience, resultType },
        summary: generatedItem.coverTitle || generatedItem.hook || generatedItem.title,
      });
      assetFeedback.showFeedback("已保存到素材库");
    } catch {
      assetFeedback.showFeedback("保存失败");
    }
  }

  return (
    <section className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="space-y-6">
        <div className="section-card lg:p-8">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-sm font-medium text-muted-foreground">抖货AI 结构迁移台</p>
              <h1 className="mt-2 text-2xl font-semibold tracking-normal text-foreground sm:text-3xl">
                AI仿写
              </h1>
              <p className="mt-3 text-sm leading-6 text-muted-foreground sm:text-base">
                基于爆款结构生成新的带货内容，避免照搬复制
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <button className="secondary-button h-10 px-4">
                <Layers3 className="h-4 w-4" />
                导入拆解结果
              </button>
              <button className="primary-button px-4">
                <History className="h-4 w-4" />
                查看仿写历史
              </button>
            </div>
          </div>
        </div>

        <div className="rounded-lg border bg-amber-50 p-4 text-sm leading-6 text-amber-900">
          {data.complianceReminder}
        </div>

        <div className="grid gap-6 2xl:grid-cols-[0.95fr_1.05fr]">
          <div className="space-y-6">
            <Panel title="输入区" description="输入爆款原结构和新的目标商品，系统只迁移结构，不复制原文。">
              <SegmentedTabs
                options={[
                  { value: "paste", label: "粘贴爆款文案" },
                  { value: "history", label: "选择历史拆解" },
                  { value: "manual", label: "手动输入结构" },
                ]}
                value={inputMode}
                onChange={(value) => setInputMode(value as InputMode)}
              />

              {inputMode === "history" ? (
                <div className="rounded-lg border bg-muted/40 p-4 text-sm leading-6 text-muted-foreground">
                  已选择最近拆解：????。你也可以在右侧历史里切换不同仿写记录。
                </div>
              ) : null}

              <Field label="原内容标题">
                <input className="input" onChange={(event) => setTitle(event.target.value)} value={title} />
              </Field>
              <Field label={inputMode === "manual" ? "手动输入结构" : "原内容结构"}>
                <textarea
                  className="input min-h-24 resize-none py-3"
                  onChange={(event) => setSourceStructure(event.target.value)}
                  value={sourceStructure}
                />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="目标商品">
                  <input className="input" onChange={(event) => setTargetProduct(event.target.value)} value={targetProduct} />
                </Field>
                <Field label="目标类目">
                  <select className="input" onChange={(event) => setTargetCategory(event.target.value)} value={targetCategory}>
                    {categoryOptions.map((option) => (
                      <option key={option}>{option}</option>
                    ))}
                  </select>
                </Field>
              </div>
              <Field label="目标人群">
                <input className="input" onChange={(event) => setTargetAudience(event.target.value)} value={targetAudience} />
              </Field>
            </Panel>

            <Panel title="仿写模式" description="选择要保留的内容资产和迁移方式。">
              <OptionPills options={data.rewriteModes} value={rewriteMode} onChange={setRewriteMode} />
            </Panel>

            <Panel title="内容类型" description="选择输出为图文或短视频脚本。">
              <div className="grid gap-3 sm:grid-cols-2">
                <ChoiceCard
                  active={contentType === "imageText"}
                  icon={<FileText className="h-5 w-5" />}
                  label="图文"
                  onClick={() => setContentType("imageText")}
                />
                <ChoiceCard
                  active={contentType === "video"}
                  icon={<Wand2 className="h-5 w-5" />}
                  label="短视频脚本"
                  onClick={() => setContentType("video")}
                />
              </div>
            </Panel>

            {showFashionOptions ? (
              <Panel title="服饰专项参数" description="男装/女装仿写会额外约束风格、场景和人设。">
                <OptionRow label="风格" options={data.fashionStyles} value={fashionStyle} onChange={setFashionStyle} />
                <OptionRow label="场景" options={data.scenes} value={scene} onChange={setScene} />
                <OptionRow label="人设" options={data.personas} value={persona} onChange={setPersona} />
              </Panel>
            ) : null}
          </div>

          <div className="space-y-6">
            <Panel title="改写强度" description="控制和原内容结构的距离。">
              <div className="grid gap-3">
                {data.rewriteStrengths.map((item) => (
                  <button
                    key={item.label}
                    className={cn(
                      "rounded-lg border p-4 text-left transition-colors",
                      strength === item.label
                        ? "border-primary bg-primary text-primary-foreground"
                        : "bg-background hover:bg-muted",
                    )}
                    onClick={() => setStrength(item.label)}
                    type="button"
                  >
                    <p className="text-sm font-semibold">{item.label}</p>
                    <p className={cn("mt-1 text-sm", strength === item.label ? "text-primary-foreground/75" : "text-muted-foreground")}>
                      {item.description}
                    </p>
                  </button>
                ))}
              </div>

              <div className="rounded-lg bg-muted/60 p-4 text-sm leading-6 text-muted-foreground">
                当前配置：{contentTypeLabels[contentType]} / {rewriteMode} / {targetCategory} / {strength}
              </div>
              <button
                className="primary-button h-11 w-full disabled:cursor-not-allowed disabled:opacity-70"
                disabled={isRewriting}
                onClick={startRewrite}
                type="button"
              >
                {isRewriting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                {isRewriting ? "仿写中..." : "开始仿写"}
              </button>
            </Panel>

            <Panel
              title="结果区"
              description={`结构迁移结果预览 · 第 ${rewriteVersion} 次 · ${aiStatusLabel(generationMode, provider)}`}
            >
              {rewriteError ? (
                <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm leading-6 text-red-700">
                  {rewriteError}
                </div>
              ) : null}
              {isRewriting ? (
                <LoadingState />
              ) : resultType === "imageText" ? (
                <>
                  <AiStatusNotice mode={generationMode} provider={provider} />
                  <ImageTextResult item={generatedItem} />
                </>
              ) : (
                <>
                  <AiStatusNotice mode={generationMode} provider={provider} />
                  <VideoResult item={generatedItem} />
                </>
              )}
            </Panel>
          </div>
        </div>

        <BottomActions
          assetLabel={assetFeedback.label}
          batchLabel={batchFeedback.label}
          copyLabel={copyFeedback.label}
          isRewriting={isRewriting}
          onCopy={copyCurrentResult}
          onRewrite={startRewrite}
          onSaveAsset={saveCurrentResultToAsset}
          onStartBatch={showBatchUpcoming}
        />
      </div>

      <aside className="space-y-4 section-card p-5 xl:sticky xl:top-24 xl:self-start">
        <div>
          <h2 className="text-lg font-semibold text-foreground">仿写历史</h2>
          <p className="mt-1 text-sm text-muted-foreground">点击恢复仿写结果。</p>
        </div>
        <div className="space-y-2">
          {historyRecords.length ? historyRecords.map((item) => (
            <button
              key={item.id}
              className={cn(
                "w-full rounded-lg border p-3 text-left transition-colors hover:bg-muted",
                activeHistoryId === item.id && "border-primary bg-primary text-primary-foreground hover:bg-primary",
              )}
              onClick={() => loadHistory(item.id)}
              type="button"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-semibold">{historyTitle(item)}</span>
                <Clock3 className="h-4 w-4 shrink-0 opacity-70" />
              </div>
              <p className={cn("mt-2 text-xs", activeHistoryId === item.id ? "text-primary-foreground/75" : "text-muted-foreground")}>
                {item.input_payload.contentType === "video" ? "短视频脚本" : "图文"} · {item.mode === "ai" ? "AI" : "备用"} · {formatHistoryTime(item.created_at)}
              </p>
            </button>
          )) : (
            <HistoryEmptyState />
          )}
        </div>
      </aside>
    </section>
  );
}

function HistoryEmptyState() {
  return (
    <div className="empty-state">
      暂无历史
    </div>
  );
}

function historyTitle(record: RewriteHistoryRecord) {
  const firstItem = record.output_payload.generatedItems?.[0];
  return firstItem?.title || record.input_payload.targetProduct || "未命名仿写";
}

function AiStatusNotice({ mode, provider }: { mode: RewriteGenerateResponse["mode"]; provider: string }) {
  if (mode === "mock") {
    return null;
  }

  return (
    <div
      className={cn(
        "mb-4 rounded-lg border p-3 text-sm leading-6",
        mode === "fallback_mock" ? "border-amber-200 bg-amber-50 text-amber-900" : "border-emerald-200 bg-emerald-50 text-emerald-800",
      )}
    >
      {aiStatusLabel(mode, provider)}
    </div>
  );
}

function Panel({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <section className="section-card p-5">
      <div>
        <h2 className="text-lg font-semibold text-foreground">{title}</h2>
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

function SegmentedTabs({
  options,
  value,
  onChange,
}: {
  options: { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="grid gap-2 rounded-lg bg-muted p-1 sm:grid-cols-3">
      {options.map((option) => (
        <button
          key={option.value}
          className={cn(
            "inline-flex h-10 items-center justify-center rounded-md px-3 text-sm font-medium transition-colors",
            value === option.value ? "bg-white text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
          )}
          onClick={() => onChange(option.value)}
          type="button"
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function OptionPills({ options, value, onChange }: { options: string[]; value: string; onChange: (value: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((option) => (
        <button
          key={option}
          className={cn(
            "h-9 rounded-md border px-3 text-sm font-medium transition-colors",
            value === option ? "border-primary bg-primary text-primary-foreground" : "bg-white text-muted-foreground hover:bg-muted",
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

function OptionRow({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: string[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="grid gap-2">
      <span className="text-sm font-medium text-foreground">{label}</span>
      <OptionPills options={options} value={value} onChange={onChange} />
    </div>
  );
}

function ChoiceCard({
  active,
  icon,
  label,
  onClick,
}: {
  active: boolean;
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      className={cn(
        "flex h-20 items-center gap-3 rounded-lg border p-4 text-left transition-colors",
        active ? "border-primary bg-primary text-primary-foreground" : "bg-background hover:bg-muted",
      )}
      onClick={onClick}
      type="button"
    >
      {icon}
      <span className="text-sm font-semibold">{label}</span>
    </button>
  );
}

function LoadingState() {
  return (
    <div className="flex min-h-80 flex-col items-center justify-center rounded-lg border bg-muted/30 text-center">
      <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      <h3 className="mt-4 text-base font-semibold text-foreground">正在进行结构迁移</h3>
      <p className="mt-2 text-sm text-muted-foreground">正在重写表达、替换商品卖点，并检查照搬风险。</p>
    </div>
  );
}

function ImageTextResult({ item }: { item: RewriteGeneratedItem }) {
  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <p className="text-xs font-medium text-muted-foreground">新标题</p>
        <h3 className="mt-2 text-base font-semibold leading-6 text-foreground">{safeText(item.title, "未命名内容")}</h3>
      </div>
      <div className="rounded-xl border border-slate-800 bg-slate-950 p-5 text-white shadow-lg shadow-slate-950/10">
        <p className="text-xs font-medium text-white/60">新封面标题</p>
        <h3 className="mt-2 text-xl font-semibold">{safeText(item.coverTitle || item.title, "暂无封面标题")}</h3>
      </div>
      <ResultList title="分页文案" items={item.pages ?? []} />
      <InfoBlock title="结尾 CTA" content={item.cta} tone="green" />
      <ResultList title="与原文差异点" items={item.differences} />
      <ResultList title="合规提醒" items={item.complianceTips} tone="amber" />
    </div>
  );
}

function VideoResult({ item }: { item: RewriteGeneratedItem }) {
  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <p className="text-xs font-medium text-muted-foreground">新标题</p>
        <h3 className="mt-2 text-base font-semibold leading-6 text-foreground">{safeText(item.title, "未命名内容")}</h3>
      </div>
      <div className="rounded-xl border border-slate-800 bg-slate-950 p-5 text-white shadow-lg shadow-slate-950/10">
        <p className="text-xs font-medium text-white/60">新 Hook</p>
        <h3 className="mt-2 text-lg font-semibold leading-7">{safeText(item.hook || item.title, "暂无 Hook")}</h3>
      </div>
      <ResultList title="镜头脚本" items={item.shots ?? []} />
      <InfoBlock title="口播文案" content={item.voiceover ?? ""} />
      <ResultList title="字幕文案" items={item.subtitles ?? []} />
      <InfoBlock title="CTA" content={item.cta} tone="green" />
      <ResultList title="与原内容差异点" items={item.differences} />
      <ResultList title="合规提醒" items={item.complianceTips} tone="amber" />
    </div>
  );
}

function ResultList({ title, items, tone = "default" }: { title: string; items: string[]; tone?: "default" | "amber" }) {
  return (
    <div className={cn("rounded-xl border p-4", tone === "amber" ? "border-amber-200 bg-amber-50 text-amber-900" : "border-slate-200 bg-slate-50/80")}>
      <p className="text-sm font-semibold text-foreground">{title}</p>
      <div className="mt-3 space-y-2">
        {safeList(items).map((item, index) => (
          <p key={`${title}-${index}-${item}`} className="rounded-lg bg-white p-3 text-sm leading-6 text-foreground ring-1 ring-slate-200">
            {title === "分页文案" ? `第 ${index + 1} 页：` : null}
            {item}
          </p>
        ))}
      </div>
    </div>
  );
}

function InfoBlock({ title, content, tone = "default" }: { title: string; content: string; tone?: "default" | "green" | "amber" }) {
  return (
    <div
      className={cn(
        "rounded-xl border p-4 text-sm leading-6",
        tone === "green" && "bg-emerald-50 text-emerald-800",
        tone === "amber" && "bg-amber-50 text-amber-900",
        tone === "default" && "bg-background text-foreground",
      )}
    >
      <p className="font-semibold">{title}</p>
      <p className="mt-2">{safeText(content)}</p>
    </div>
  );
}

function BottomActions({
  assetLabel,
  batchLabel,
  copyLabel,
  isRewriting,
  onCopy,
  onRewrite,
  onSaveAsset,
  onStartBatch,
}: {
  assetLabel: string;
  batchLabel: string;
  copyLabel: string;
  isRewriting: boolean;
  onCopy: () => void;
  onRewrite: () => void;
  onSaveAsset: () => void;
  onStartBatch: () => void;
}) {
  return (
    <div className="grid gap-3 section-card p-5 sm:grid-cols-2 xl:grid-cols-5">
      <ActionButton icon={<ClipboardCopy className="h-4 w-4" />} label={copyLabel} onClick={onCopy} />
      <ActionButton disabled={isRewriting} icon={<RefreshCw className="h-4 w-4" />} label="重新仿写" onClick={onRewrite} />
      <Link
        className="secondary-button h-10 px-4"
        href="/content-factory"
      >
        <PlusCircle className="h-4 w-4" />
        加入内容工厂
      </Link>
      <ActionButton icon={<Archive className="h-4 w-4" />} label={batchLabel} onClick={onStartBatch} />
      <ActionButton icon={<Save className="h-4 w-4" />} label={assetLabel} onClick={onSaveAsset} />
    </div>
  );
}

function ActionButton({
  disabled = false,
  icon,
  label,
  onClick,
}: {
  disabled?: boolean;
  icon: React.ReactNode;
  label: string;
  onClick?: () => void;
}) {
  return (
    <button
      className="secondary-button h-10 px-4 disabled:cursor-not-allowed disabled:opacity-70"
      disabled={disabled}
      onClick={onClick}
      type="button"
    >
      {icon}
      {label}
    </button>
  );
}

function formatRewriteItem(item: RewriteGeneratedItem, resultType: ContentType) {
  return formatCopySections([
    { title: "内容类型", content: resultType === "video" ? "短视频脚本" : "图文内容" },
    { title: "标题", content: item.title },
    { title: "封面标题", content: item.coverTitle },
    { title: "分页内容", content: item.pages },
    { title: "Hook", content: item.hook },
    { title: "镜头脚本", content: item.shots },
    { title: "口播文案", content: item.voiceover },
    { title: "字幕文案", content: item.subtitles },
    { title: "CTA", content: item.cta },
    { title: "差异点", content: item.differences },
    { title: "合规提醒", content: item.complianceTips },
  ]);
}
