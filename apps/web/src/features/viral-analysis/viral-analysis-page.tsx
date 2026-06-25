"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Archive,
  ClipboardCopy,
  Clock3,
  FileImage,
  FileText,
  History,
  Layers3,
  Link as LinkIcon,
  Loader2,
  Save,
  Sparkles,
  Upload,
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

import data from "./viral-analysis-data.json";
import {
  shouldShowFashionAnalysis,
  shouldShowImageTextAnalysis,
  shouldShowVideoAnalysis,
} from "./viral-analysis-rules.mjs";

type InputMode = "videoLink" | "imageTextLink" | "upload";
type SourceType = "video" | "article" | "outfit" | "review";
type TimelineItem = {
  timeRange: string;
  purpose: string;
  script: string;
  visualSuggestion: string;
};
type ViralAnalysis = {
  score: number;
  conversionPotential: string;
  contentType: string;
  reusableDirection: string;
  mainHooks: string[];
  reusableTemplates: string[];
  complianceTips: string[];
  timeline?: TimelineItem[] | null;
  hookAnalysis?: string | null;
  painPointAnalysis?: string | null;
  productShowcaseAnalysis?: string | null;
  ctaAnalysis: string;
  shotSuggestions?: string[] | null;
  subtitleStyle?: string | null;
  voiceoverStructure?: string | null;
  coverTitleStructure?: string | null;
  pageStructure?: string[] | null;
  titleFormula?: string | null;
  emotionPath?: string | null;
  beforeAfterContrast?: string | null;
  bodyFitPoints?: string[] | null;
  outfitScenario?: string[] | null;
  movementSuggestions?: string[] | null;
  genderReuseDirection?: string | null;
};
type ViralAnalysisResponse = {
  analysis: ViralAnalysis;
  usage: Record<string, number | string>;
  mode: "mock" | "ai" | "fallback_mock";
  provider: string;
  model: string;
};
type ViralAnalysisInput = {
  sourceType: SourceType;
  sourceText: string;
  sourceUrl: string;
  category: string;
  targetUseCase: string;
};
type ViralHistoryRecord = AiHistoryRecord<ViralAnalysisInput, ViralAnalysisResponse>;

const categoryOptions = ["女装", "男装", "美妆", "家居", "数码"];
const initialAnalysis: ViralAnalysis = {
  score: data.overview.score,
  conversionPotential: data.overview.conversionPotential,
  contentType: data.overview.contentType,
  reusableDirection: data.overview.reuseDirection,
  mainHooks: [data.overview.mainHotspot],
  reusableTemplates: data.reusableTemplates.map((template) => `${template.title}：${template.content}`),
  complianceTips: ["只复用结构和转化逻辑，不搬运原文表达。"],
  timeline: data.mockResults.video.timeline.map((item) => ({
    timeRange: item.time,
    purpose: item.time,
    script: item.content,
    visualSuggestion: item.content,
  })),
  hookAnalysis: data.overview.mainHotspot,
  painPointAnalysis: "通过身材痛点和错误穿法制造代入感。",
  productShowcaseAnalysis: "用上身对比承接商品卖点。",
  ctaAnalysis: "引导收藏选购公式，降低决策成本。",
  shotSuggestions: data.mockResults.video.shots,
  subtitleStyle: data.mockResults.video.subtitleStyle,
  voiceoverStructure: data.mockResults.video.voiceoverStructure,
  coverTitleStructure: data.mockResults.imageText.pageStructure[0].content,
  pageStructure: data.mockResults.imageText.pageStructure.map((item) => `${item.title}：${item.content}`),
  titleFormula: data.mockResults.imageText.titlePatterns.join(" / "),
  emotionPath: data.mockResults.imageText.emotionPath,
  beforeAfterContrast: data.mockResults.fashion.tryOnComparison,
  bodyFitPoints: data.mockResults.fashion.bodyFitPoints,
  outfitScenario: data.mockResults.fashion.sceneStyling,
  movementSuggestions: data.mockResults.fashion.motionTips,
  genderReuseDirection: data.mockResults.fashion.reuseDirections.join("；"),
};

function mapCaseTypeToSourceType(caseType: string): SourceType {
  if (caseType === "图文") {
    return "article";
  }
  if (caseType === "服饰试穿") {
    return "outfit";
  }
  if (caseType === "商品测评") {
    return "review";
  }
  return "video";
}

export function ViralAnalysisPage() {
  const { refreshUser } = useAuth();
  const [inputMode, setInputMode] = useState<InputMode>("videoLink");
  const [caseType, setCaseType] = useState(data.caseTypes[2]);
  const [caseUrl, setCaseUrl] = useState("https://douyin.com/video/xxx");
  const [sourceText, setSourceText] = useState("小个子女生穿阔腿裤显矮，先展示错误穿法，再用高腰阔腿裤做前后对比。");
  const [category, setCategory] = useState("女装");
  const [targetUseCase, setTargetUseCase] = useState("为女装高腰阔腿裤生成可复用的图文和短视频结构");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<ViralAnalysis>(initialAnalysis);
  const [analysisMode, setAnalysisMode] = useState<ViralAnalysisResponse["mode"]>("mock");
  const [provider, setProvider] = useState("mock");
  const [analysisError, setAnalysisError] = useState("");
  const [activeHistoryId, setActiveHistoryId] = useState("");
  const [historyRecords, setHistoryRecords] = useState<ViralHistoryRecord[]>([]);
  const [analysisVersion, setAnalysisVersion] = useState(1);
  const copyFeedback = useActionFeedback("复制结构");
  const saveFeedback = useActionFeedback("保存拆解");
  const assetFeedback = useActionFeedback("加入素材库");


  const showVideo = shouldShowVideoAnalysis(caseType);
  const showImageText = shouldShowImageTextAnalysis(caseType);
  const showFashion = shouldShowFashionAnalysis(caseType);

  useEffect(() => {
    void loadHistoryRecords();
  }, []);

  async function loadHistoryRecords() {
    try {
      const response = await apiClient.get<AiHistoryResponse<ViralAnalysisInput, ViralAnalysisResponse>>("/api/viral-analysis/history");
      setHistoryRecords(response.data.records);
    } catch {
      setHistoryRecords([]);
    }
  }

  async function startAnalysis() {
    setIsAnalyzing(true);
    setAnalysisError("");

    try {
      const response = await apiClient.post<ViralAnalysisResponse>("/api/viral-analysis/analyze", {
        sourceType: mapCaseTypeToSourceType(caseType),
        sourceText,
        sourceUrl: inputMode === "upload" ? "" : caseUrl,
        category,
        targetUseCase,
      });

      setAnalysis(response.data.analysis ?? initialAnalysis);
      setAnalysisMode(response.data.mode);
      setProvider(response.data.provider);
      setActiveHistoryId("");
      setIsAnalyzing(false);
      setAnalysisVersion((current) => current + 1);
      await refreshUser();
      await loadHistoryRecords();
    } catch (error) {
      setAnalysisError(friendlyAiError(error, "拆解"));
      setIsAnalyzing(false);
    }
  }

  function loadHistory(historyId: string) {
    const record = historyRecords.find((historyCase) => historyCase.id === historyId);

    if (record) {
      setActiveHistoryId(record.id);
      setCaseType(sourceTypeToCaseType(record.input_payload.sourceType));
      setSourceText(record.input_payload.sourceText ?? "");
      setCaseUrl(record.input_payload.sourceUrl ?? "");
      setCategory(record.input_payload.category ?? "女装");
      setTargetUseCase(record.input_payload.targetUseCase ?? "");
      setAnalysis(record.output_payload.analysis ?? initialAnalysis);
      setAnalysisMode(record.mode);
      setProvider(record.provider);
      setAnalysisError("");
      setAnalysisVersion((current) => current + 1);
      return;
    }

    return;
  }

  async function copyCurrentAnalysis() {
    const copied = await copyToClipboard(formatViralAnalysis(analysis));
    copyFeedback.showFeedback(copied ? COPY_SUCCESS_MESSAGE : COPY_FAILURE_MESSAGE);
  }

  function showSaveUpcoming() {
    saveFeedback.showFeedback(UPCOMING_FEATURE_MESSAGE);
  }

  async function saveCurrentAnalysisToAsset() {
    try {
      await createAsset({
        title: `${caseType}爆款拆解`,
        assetType: "viral_analysis",
        category,
        tags: [caseType, "爆款拆解", analysis.contentType],
        source: "爆款拆解",
        contentPayload: { analysis, sourceText, caseUrl, category, targetUseCase },
        summary: analysis.reusableDirection || analysis.ctaAnalysis || "爆款拆解结果",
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
              <p className="text-sm font-medium text-muted-foreground">抖货AI 内容研究台</p>
              <h1 className="mt-2 text-2xl font-semibold tracking-normal text-foreground sm:text-3xl">
                爆款拆解
              </h1>
              <p className="mt-3 text-sm leading-6 text-muted-foreground sm:text-base">
                拆解图文和短视频爆款结构，提炼可复用的带货套路
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <button className="secondary-button h-10 px-4">
                <Upload className="h-4 w-4" />
                上传案例
              </button>
              <button className="primary-button px-4">
                <History className="h-4 w-4" />
                查看拆解历史
              </button>
            </div>
          </div>
        </div>

        <div className="grid gap-6 2xl:grid-cols-[0.9fr_1.1fr]">
          <Panel title="案例输入" description="输入案例链接或文本，调用后端 AI 拆解可复用结构。">
            <div className="grid gap-2 rounded-lg bg-muted p-1 sm:grid-cols-3">
              <ModeButton
                active={inputMode === "videoLink"}
                icon={<LinkIcon className="h-4 w-4" />}
                label="抖音视频链接"
                onClick={() => setInputMode("videoLink")}
              />
              <ModeButton
                active={inputMode === "imageTextLink"}
                icon={<FileText className="h-4 w-4" />}
                label="图文链接"
                onClick={() => setInputMode("imageTextLink")}
              />
              <ModeButton
                active={inputMode === "upload"}
                icon={<FileImage className="h-4 w-4" />}
                label="上传视频/图片"
                onClick={() => setInputMode("upload")}
              />
            </div>

            {inputMode === "upload" ? (
              <div className="rounded-lg border border-dashed bg-muted/40 p-8 text-center">
                <Upload className="mx-auto h-8 w-8 text-muted-foreground" />
                <h3 className="mt-4 text-sm font-semibold text-foreground">上传视频/图片</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  当前先使用下方文本描述进行 AI 拆解，后续可接入素材解析。
                </p>
              </div>
            ) : (
              <label className="grid gap-2">
                <span className="text-sm font-medium text-foreground">
                  {inputMode === "videoLink" ? "抖音视频链接" : "图文链接"}
                </span>
                <input
                  className="input"
                  onChange={(event) => setCaseUrl(event.target.value)}
                  placeholder="https://douyin.com/video/xxx"
                  value={caseUrl}
                />
              </label>
            )}

            <label className="grid gap-2">
              <span className="text-sm font-medium text-foreground">案例文本/结构描述</span>
              <textarea
                className="input min-h-24 resize-none py-3"
                onChange={(event) => setSourceText(event.target.value)}
                value={sourceText}
              />
            </label>

            <div>
              <p className="text-sm font-medium text-foreground">案例类型</p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {data.caseTypes.map((type) => (
                  <button
                    key={type}
                    className={cn(
                      "h-10 rounded-md border px-3 text-sm font-medium transition-colors",
                      caseType === type
                        ? "border-primary bg-primary text-primary-foreground"
                        : "bg-white text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                    onClick={() => setCaseType(type)}
                    type="button"
                  >
                    {type}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="grid gap-2">
                <span className="text-sm font-medium text-foreground">类目</span>
                <select className="input" onChange={(event) => setCategory(event.target.value)} value={category}>
                  {categoryOptions.map((option) => (
                    <option key={option}>{option}</option>
                  ))}
                </select>
              </label>
              <label className="grid gap-2">
                <span className="text-sm font-medium text-foreground">目标用途</span>
                <input className="input" onChange={(event) => setTargetUseCase(event.target.value)} value={targetUseCase} />
              </label>
            </div>

            <button
              className="primary-button h-11 w-full disabled:cursor-not-allowed disabled:opacity-70"
              disabled={isAnalyzing}
              onClick={startAnalysis}
              type="button"
            >
              {isAnalyzing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {isAnalyzing ? "拆解中..." : "开始拆解"}
            </button>
          </Panel>

          <Panel
            title="拆解结果总览"
            description={`当前案例：$???? · 第 ${analysisVersion} 次 · ${aiStatusLabel(analysisMode, provider)}`}
          >
            {analysisError ? (
              <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm leading-6 text-red-700">
                {analysisError}
              </div>
            ) : null}
            {isAnalyzing ? (
              <LoadingState />
            ) : (
              <div className="space-y-4">
                <AiStatusNotice mode={analysisMode} provider={provider} />
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  <OverviewStat label="爆款评分" value={`${analysis.score}`} />
                  <OverviewStat label="转化潜力" value={safeText(analysis.conversionPotential, "待分析")} />
                  <OverviewStat label="内容类型" value={safeText(analysis.contentType, "待分析")} />
                  <OverviewStat label="主要爆点" value={safeList(analysis.mainHooks, "待分析")[0]} />
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-950 p-5 text-white shadow-lg shadow-slate-950/10">
                  <p className="text-xs font-medium text-white/60">适合复用方向</p>
                  <p className="mt-2 text-sm leading-6">{safeText(analysis.reusableDirection, "暂无复用方向")}</p>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
                  合规提醒：{safeList(analysis.complianceTips, "暂无合规提醒").join("；")}
                </div>
              </div>
            )}
          </Panel>
        </div>

        {!isAnalyzing ? (
          <div className="space-y-6">
            {showVideo ? <VideoAnalysis analysis={analysis} /> : null}
            {showImageText ? <ImageTextAnalysis analysis={analysis} /> : null}
            {showFashion ? <FashionAnalysis analysis={analysis} /> : null}
            <ReusableTemplates templates={analysis.reusableTemplates} />
            <BottomActions
              assetLabel={assetFeedback.label}
              copyLabel={copyFeedback.label}
              onCopy={copyCurrentAnalysis}
              onSave={showSaveUpcoming}
              onSaveAsset={saveCurrentAnalysisToAsset}
              saveLabel={saveFeedback.label}
            />
          </div>
        ) : null}
      </div>

      <aside className="space-y-4 section-card p-5 xl:sticky xl:top-24 xl:self-start">
        <div>
          <h2 className="text-lg font-semibold text-foreground">历史案例</h2>
          <p className="mt-1 text-sm text-muted-foreground">点击恢复拆解结果。</p>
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
                <span className="rounded-md bg-white/10 px-2 py-1 text-xs font-medium">{item.output_payload.analysis?.score ?? "-"}</span>
              </div>
              <p className={cn("mt-2 text-xs", activeHistoryId === item.id ? "text-primary-foreground/75" : "text-muted-foreground")}>
                {sourceTypeToCaseType(item.input_payload.sourceType)} · {item.mode === "ai" ? "AI" : "备用"} · {formatHistoryTime(item.created_at)}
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

function sourceTypeToCaseType(sourceType: SourceType) {
  if (sourceType === "article") {
    return "图文";
  }
  if (sourceType === "outfit") {
    return "服饰试穿";
  }
  if (sourceType === "review") {
    return "商品测评";
  }
  return "短视频";
}

function HistoryEmptyState() {
  return (
    <div className="empty-state">
      暂无历史
    </div>
  );
}

function historyTitle(record: ViralHistoryRecord) {
  return record.output_payload.analysis?.mainHooks?.[0] || record.input_payload.targetUseCase || "未命名拆解";
}

function AiStatusNotice({ mode, provider }: { mode: ViralAnalysisResponse["mode"]; provider: string }) {
  if (mode === "mock") {
    return null;
  }

  return (
    <div
      className={cn(
        "rounded-lg border p-3 text-sm leading-6",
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

function ModeButton({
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
        "inline-flex h-10 items-center justify-center gap-2 rounded-md px-3 text-sm font-medium transition-colors",
        active ? "bg-white text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
      )}
      onClick={onClick}
      type="button"
    >
      {icon}
      {label}
    </button>
  );
}

function LoadingState() {
  return (
    <div className="flex min-h-72 flex-col items-center justify-center rounded-lg border bg-muted/30 text-center">
      <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      <h3 className="mt-4 text-base font-semibold text-foreground">正在拆解爆款结构</h3>
      <p className="mt-2 text-sm text-muted-foreground">正在模拟识别 Hook、内容节奏、卖点和 CTA。</p>
    </div>
  );
}

function OverviewStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-2 truncate text-lg font-semibold text-foreground">{value}</p>
    </div>
  );
}

function VideoAnalysis({ analysis }: { analysis: ViralAnalysis }) {
  const timeline =
    analysis.timeline && analysis.timeline.length
      ? analysis.timeline
      : [
          {
            timeRange: "待分析",
            purpose: "待分析",
            script: "暂无时间线拆解",
            visualSuggestion: "暂无画面建议",
          },
        ];

  return (
    <Panel title="短视频拆解结果" description="适用于短视频、服饰试穿和商品测评案例。">
      <div className="grid gap-3">
        {timeline.map((item, index) => (
          <div key={`${item.timeRange}-${item.purpose}-${index}`} className="rounded-xl border border-slate-200 bg-slate-50/80 p-4">
            <p className="text-sm font-semibold text-foreground">{safeText(item.timeRange || item.purpose, "未标注时间")}</p>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{safeText(item.script)}</p>
            <p className="mt-2 text-xs leading-5 text-muted-foreground">画面：{safeText(item.visualSuggestion)}</p>
          </div>
        ))}
      </div>
      <InfoBlock title="Hook 拆解" content={analysis.hookAnalysis ?? ""} />
      <InfoBlock title="痛点拆解" content={analysis.painPointAnalysis ?? ""} />
      <InfoBlock title="商品展示拆解" content={analysis.productShowcaseAnalysis ?? ""} />
      <InfoBlock title="CTA 拆解" content={analysis.ctaAnalysis} />
      <AnalysisList title="镜头建议" items={analysis.shotSuggestions ?? []} />
      <InfoBlock title="字幕特点" content={analysis.subtitleStyle ?? ""} />
      <InfoBlock title="口播结构" content={analysis.voiceoverStructure ?? ""} />
    </Panel>
  );
}

function ImageTextAnalysis({ analysis }: { analysis: ViralAnalysis }) {
  return (
    <Panel title="图文拆解结果" description="拆解封面、分页节奏、标题套路和情绪路径。">
      <InfoBlock title="封面标题结构" content={analysis.coverTitleStructure ?? ""} />
      <AnalysisList title="分页结构" items={analysis.pageStructure ?? []} />
      <InfoBlock title="标题公式" content={analysis.titleFormula ?? ""} />
      <InfoBlock title="情绪路径" content={analysis.emotionPath ?? ""} />
      <InfoBlock title="CTA 拆解" content={analysis.ctaAnalysis} />
    </Panel>
  );
}

function FashionAnalysis({ analysis }: { analysis: ViralAnalysis }) {
  return (
    <Panel title="服饰专项拆解" description="围绕试穿、身材适配和男装女装复用方向展开。">
      <InfoBlock title="上身前后对比" content={analysis.beforeAfterContrast ?? ""} />
      <AnalysisList title="身材适配点" items={analysis.bodyFitPoints ?? []} />
      <AnalysisList title="场景穿搭" items={analysis.outfitScenario ?? []} />
      <AnalysisList title="镜头动作建议" items={analysis.movementSuggestions ?? []} />
      <InfoBlock title="适合男装/女装的复用方向" content={analysis.genderReuseDirection ?? ""} />
    </Panel>
  );
}

function ReusableTemplates({ templates }: { templates: string[] }) {
  return (
    <Panel title="可复用模板" description="将爆款结构沉淀成可直接复用的内容套路。">
      <div className="grid gap-4 lg:grid-cols-3">
        {safeList(templates, "暂无可复用模板").map((template, index) => (
          <div key={`${template}-${index}`} className="rounded-xl border border-slate-200 bg-slate-50/80 p-4">
            <div className="flex items-center gap-2">
              <Layers3 className="h-4 w-4 text-muted-foreground" />
              <h3 className="text-sm font-semibold text-foreground">模板 {index + 1}</h3>
            </div>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">{template}</p>
          </div>
        ))}
      </div>
    </Panel>
  );
}

function BottomActions({
  assetLabel,
  copyLabel,
  onCopy,
  onSave,
  onSaveAsset,
  saveLabel,
}: {
  assetLabel: string;
  copyLabel: string;
  onCopy: () => void;
  onSave: () => void;
  onSaveAsset: () => void;
  saveLabel: string;
}) {
  return (
    <div className="grid gap-3 section-card p-5 sm:grid-cols-2 xl:grid-cols-4">
      <Link
        className="primary-button px-4"
        href="/rewrite"
      >
        <Wand2 className="h-4 w-4" />
        一键仿写
      </Link>
      <ActionButton icon={<Save className="h-4 w-4" />} label={saveLabel} onClick={onSave} />
      <ActionButton icon={<ClipboardCopy className="h-4 w-4" />} label={copyLabel} onClick={onCopy} />
      <ActionButton icon={<Archive className="h-4 w-4" />} label={assetLabel} onClick={onSaveAsset} />
    </div>
  );
}

function ActionButton({ icon, label, onClick }: { icon: React.ReactNode; label: string; onClick?: () => void }) {
  return (
    <button
      className="secondary-button h-10 px-4"
      onClick={onClick}
      type="button"
    >
      {icon}
      {label}
    </button>
  );
}

function AnalysisList({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      <div className="mt-3 grid gap-2 md:grid-cols-2">
        {safeList(items).map((item, index) => (
          <div key={`${title}-${index}-${item}`} className="rounded-lg border border-slate-200 bg-slate-50/80 p-3 text-sm leading-6 text-muted-foreground">
            {item}
          </div>
        ))}
      </div>
    </div>
  );
}

function InfoBlock({ title, content }: { title: string; content: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4">
      <p className="text-sm font-semibold text-foreground">{title}</p>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">{safeText(content)}</p>
    </div>
  );
}

function formatViralAnalysis(analysis: ViralAnalysis) {
  return formatCopySections([
    { title: "爆款评分", content: analysis.score },
    { title: "转化潜力", content: analysis.conversionPotential },
    { title: "内容类型", content: analysis.contentType },
    { title: "可复用方向", content: analysis.reusableDirection },
    { title: "主要 Hook", content: analysis.mainHooks },
    { title: "可复用模板", content: analysis.reusableTemplates },
    { title: "时间线", content: analysis.timeline?.map((item) => `${item.timeRange}｜${item.purpose}\n${item.script}\n画面：${item.visualSuggestion}`) },
    { title: "Hook 分析", content: analysis.hookAnalysis },
    { title: "痛点分析", content: analysis.painPointAnalysis },
    { title: "商品展示分析", content: analysis.productShowcaseAnalysis },
    { title: "CTA 分析", content: analysis.ctaAnalysis },
    { title: "镜头建议", content: analysis.shotSuggestions },
    { title: "字幕风格", content: analysis.subtitleStyle },
    { title: "口播结构", content: analysis.voiceoverStructure },
    { title: "封面标题结构", content: analysis.coverTitleStructure },
    { title: "分页结构", content: analysis.pageStructure },
    { title: "标题公式", content: analysis.titleFormula },
    { title: "情绪路径", content: analysis.emotionPath },
    { title: "试穿对比", content: analysis.beforeAfterContrast },
    { title: "身材适配点", content: analysis.bodyFitPoints },
    { title: "穿搭场景", content: analysis.outfitScenario },
    { title: "动作建议", content: analysis.movementSuggestions },
    { title: "男女装复用方向", content: analysis.genderReuseDirection },
    { title: "合规提醒", content: analysis.complianceTips },
  ]);
}
