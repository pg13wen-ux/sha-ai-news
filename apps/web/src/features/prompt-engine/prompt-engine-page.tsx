"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Archive,
  ClipboardCopy,
  Clock3,
  Image as ImageIcon,
  Layers3,
  Loader2,
  RefreshCw,
  Upload,
  X,
  Sparkles,
  Wand2,
} from "lucide-react";

import { AiHistoryRecord, AiHistoryResponse, formatHistoryTime } from "@/lib/ai-history";
import { aiStatusLabel, friendlyAiError, safeList, safeText } from "@/lib/ai-ui";
import { COPY_FAILURE_MESSAGE, COPY_SUCCESS_MESSAGE, useActionFeedback } from "@/lib/action-feedback";
import { apiClient } from "@/lib/api-client";
import { createAsset } from "@/lib/assets";
import { useAuth } from "@/lib/auth-context";
import { copyToClipboard, formatCopySections } from "@/lib/clipboard";
import { cn } from "@/lib/utils";

type PromptRequestMode = "generate" | "reverse";
type ProviderMode = "mock" | "ai" | "fallback_mock";
type PromptCategory = "女装" | "男装" | "美妆" | "家居" | "数码" | "鞋包配饰";

type PromptItem = {
  title: string;
  imagePrompt: string;
  negativePrompt: string;
  coverText: string;
  pageStructure: string[];
  styleKeywords: string[];
  shootingAngle: string;
  composition: string;
  colorTone: string;
  visualAnalysis?: {
    visualStyle?: string;
    composition?: string;
    colorTone?: string;
    shootingAngle?: string;
    textLayout?: string;
  };
  suitableFor: string;
  complianceTips: string[];
};

type PromptGenerateInput = {
  mode: PromptRequestMode;
  category: PromptCategory;
  productName: string;
  sellingPoints: string;
  targetAudience: string;
  visualStyle: string;
  scene: string;
  imageDescription: string;
  referenceText: string;
  referenceImageBase64?: string;
  referenceImageUrl?: string;
  hasReferenceImage?: boolean;
  imageInputType?: string;
  imageSizeKb?: number;
  imageMimeType?: string;
  outputCount: number;
};

type PromptGenerateResponse = {
  prompts: PromptItem[];
  usage: Record<string, number | string>;
  mode: ProviderMode;
  provider: string;
  model: string;
};

type PromptHistoryRecord = AiHistoryRecord<PromptGenerateInput, PromptGenerateResponse>;

const categories: PromptCategory[] = ["女装", "男装", "美妆", "家居", "数码", "鞋包配饰"];
const visualStyles = ["清爽通勤", "韩系自然", "Clean Fit", "奶油风", "高级感棚拍", "真实测评感"];
const scenes = ["通勤", "约会", "周末出街", "晨间化妆台", "小户型客厅", "办公桌面"];
const outputCounts = [1, 2, 3, 5];
const allowedImageTypes = ["image/jpeg", "image/png", "image/webp"];
const maxImageSizeBytes = 5 * 1024 * 1024;

export function PromptEnginePage() {
  const { refreshUser } = useAuth();
  const [promptMode, setPromptMode] = useState<PromptRequestMode>("generate");
  const [category, setCategory] = useState<PromptCategory>("女装");
  const [productName, setProductName] = useState("女装高腰阔腿裤");
  const [sellingPoints, setSellingPoints] = useState("显腿长、遮胯、通勤日常都能穿");
  const [targetAudience, setTargetAudience] = useState("小个子女生、梨形身材女生");
  const [visualStyle, setVisualStyle] = useState("清爽通勤");
  const [scene, setScene] = useState("通勤");
  const [imageDescription, setImageDescription] = useState("爆款图文用小个子通勤穿搭做前后对比，封面突出腰线和垂感。");
  const [referenceText, setReferenceText] = useState("小个子穿裤子别只看裤长，腰线和垂感更重要。");
  const [referenceImageBase64, setReferenceImageBase64] = useState("");
  const [referenceImageName, setReferenceImageName] = useState("");
  const [referenceImageMeta, setReferenceImageMeta] = useState("");
  const [imageError, setImageError] = useState("");
  const [outputCount, setOutputCount] = useState(1);
  const [isGenerating, setIsGenerating] = useState(false);
  const [prompts, setPrompts] = useState<PromptItem[]>([]);
  const [generationMode, setGenerationMode] = useState<ProviderMode>("mock");
  const [provider, setProvider] = useState("mock");
  const [usage, setUsage] = useState<Record<string, number | string>>({});
  const [generationError, setGenerationError] = useState("");
  const [activeHistoryId, setActiveHistoryId] = useState("");
  const [historyRecords, setHistoryRecords] = useState<PromptHistoryRecord[]>([]);
  const assetFeedback = useActionFeedback("加入素材库");

  useEffect(() => {
    void loadHistoryRecords();
  }, []);

  async function loadHistoryRecords() {
    try {
      const response = await apiClient.get<AiHistoryResponse<PromptGenerateInput, PromptGenerateResponse>>("/api/prompts/history");
      setHistoryRecords(response.data.records);
    } catch {
      setHistoryRecords([]);
    }
  }

  async function generatePrompts() {
    setIsGenerating(true);
    setGenerationError("");

    try {
      const response = await apiClient.post<PromptGenerateResponse>("/api/prompts/generate", buildPayload());
      setPrompts(response.data.prompts ?? []);
      setGenerationMode(response.data.mode);
      setProvider(response.data.provider);
      setUsage(response.data.usage ?? {});
      setActiveHistoryId("");
      await refreshUser();
      await loadHistoryRecords();
    } catch (error) {
      setGenerationError(friendlyAiError(error, "提示词生成"));
    } finally {
      setIsGenerating(false);
    }
  }

  function buildPayload(): PromptGenerateInput {
    return {
      mode: promptMode,
      category,
      productName,
      sellingPoints,
      targetAudience,
      visualStyle,
      scene,
      imageDescription,
      referenceText,
      referenceImageBase64: promptMode === "reverse" ? referenceImageBase64 : "",
      referenceImageUrl: "",
      outputCount,
    };
  }

  function loadHistory(historyId: string) {
    const record = historyRecords.find((historyItem) => historyItem.id === historyId);
    if (!record) {
      return;
    }

    setActiveHistoryId(record.id);
    setPromptMode(record.input_payload.mode ?? "generate");
    setCategory(record.input_payload.category ?? "女装");
    setProductName(record.input_payload.productName ?? "");
    setSellingPoints(record.input_payload.sellingPoints ?? "");
    setTargetAudience(record.input_payload.targetAudience ?? "");
    setVisualStyle(record.input_payload.visualStyle ?? "");
    setScene(record.input_payload.scene ?? "");
    setImageDescription(record.input_payload.imageDescription ?? "");
    setReferenceText(record.input_payload.referenceText ?? "");
    setReferenceImageBase64("");
    setReferenceImageName(record.input_payload.hasReferenceImage ? "?????????" : "");
    setReferenceImageMeta(record.input_payload.hasReferenceImage ? `${record.input_payload.imageMimeType || "??"} ? ${record.input_payload.imageSizeKb || 0}KB` : "");
    setImageError("");
    setOutputCount(record.input_payload.outputCount ?? 1);
    setPrompts(record.output_payload.prompts ?? []);
    setGenerationMode(record.mode);
    setProvider(record.provider);
    setUsage(record.output_payload.usage ?? {});
    setGenerationError("");
  }

  function clearReferenceImage() {
    setReferenceImageBase64("");
    setReferenceImageName("");
    setReferenceImageMeta("");
    setImageError("");
  }

  function handleImageUpload(file: File | undefined) {
    setImageError("");
    if (!file) {
      return;
    }

    if (!allowedImageTypes.includes(file.type)) {
      clearReferenceImage();
      setImageError("??? jpg?jpeg?png?webp ???");
      return;
    }

    if (file.size > maxImageSizeBytes) {
      clearReferenceImage();
      setImageError("?????? 5MB?????????");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setReferenceImageBase64(String(reader.result || ""));
      setReferenceImageName(file.name);
      setReferenceImageMeta(`${file.type} ? ${Math.max(1, Math.round(file.size / 1024))}KB`);
    };
    reader.onerror = () => {
      clearReferenceImage();
      setImageError("?????????????");
    };
    reader.readAsDataURL(file);
  }
  async function savePromptsToAsset() {
    try {
      await createAsset({
        title: prompts[0]?.title || `${productName || "未命名商品"}提示词方案`,
        assetType: "prompt",
        category,
        tags: [promptMode === "generate" ? "生成提示词" : "反推提示词", visualStyle, scene],
        source: "AI提示词",
        contentPayload: { prompts, productName, category, sellingPoints, targetAudience, visualStyle, scene, promptMode },
        summary: prompts[0]?.coverText || prompts[0]?.imagePrompt || "AI提示词方案",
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
              <p className="text-sm font-medium text-muted-foreground">抖货AI 视觉提示词模块</p>
              <h1 className="mt-2 text-2xl font-semibold tracking-normal text-foreground sm:text-3xl">AI提示词</h1>
              <p className="mt-3 text-sm leading-6 text-muted-foreground sm:text-base">
                生成和反推适合抖音图文带货的视觉提示词
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <CopyActionButton icon={<ClipboardCopy className="h-4 w-4" />} label="复制整套方案" value={formatAllPrompts(prompts)} />
              <Link
                className="primary-button px-4"
                href="/content-factory"
              >
                <Layers3 className="h-4 w-4" />
                用于内容工厂
              </Link>
            </div>
          </div>
        </div>

        <div className="grid gap-6 2xl:grid-cols-[0.92fr_1.08fr]">
          <div className="space-y-6">
            <Panel title="模式选择" description="选择从商品生成提示词，或从爆款图文描述反推结构。">
              <div className="grid gap-2 rounded-lg bg-muted p-1 sm:grid-cols-2">
                <ModeButton active={promptMode === "generate"} icon={<Sparkles className="h-4 w-4" />} label="生成提示词" onClick={() => setPromptMode("generate")} />
                <ModeButton active={promptMode === "reverse"} icon={<Wand2 className="h-4 w-4" />} label="反推提示词" onClick={() => setPromptMode("reverse")} />
              </div>
            </Panel>

            <Panel
              title={promptMode === "generate" ? "商品信息" : "反推输入"}
              description={promptMode === "generate" ? "录入商品、卖点和人群，生成可用于 AI 作图的图文方案。" : "输入爆款图文描述和参考文案，只提炼结构，不照搬原图。"}
            >
              {promptMode === "reverse" ? (
                <>
                  <div className="rounded-lg border border-dashed bg-muted/30 p-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="text-sm font-semibold text-foreground">??????</p>
                        <p className="mt-1 text-sm leading-6 text-muted-foreground">?? jpg?jpeg?png?webp??? 5MB?</p>
                      </div>
                      <label className="secondary-button cursor-pointer px-4">
                        <Upload className="h-4 w-4" />
                        ????
                        <input
                          accept="image/jpeg,image/png,image/webp"
                          className="sr-only"
                          onChange={(event) => handleImageUpload(event.target.files?.[0])}
                          type="file"
                        />
                      </label>
                    </div>
                    {referenceImageName ? (
                      <div className="mt-3 flex items-center justify-between gap-3 rounded-md bg-white p-3 text-sm">
                        <div>
                          <p className="font-medium text-foreground">{referenceImageName}</p>
                          <p className="mt-1 text-xs text-muted-foreground">{referenceImageMeta}</p>
                        </div>
                        <button className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground" onClick={clearReferenceImage} type="button">
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ) : null}
                    {imageError ? <p className="mt-3 text-sm text-red-600">{imageError}</p> : null}
                  </div>
                  <Field label="参考图文描述">
                    <textarea className="input min-h-24 resize-none py-3" onChange={(event) => setImageDescription(event.target.value)} value={imageDescription} />
                  </Field>
                  <Field label="参考文案">
                    <textarea className="input min-h-24 resize-none py-3" onChange={(event) => setReferenceText(event.target.value)} value={referenceText} />
                  </Field>
                </>
              ) : null}

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={promptMode === "reverse" ? "希望迁移到的商品" : "商品名称"}>
                  <input className="input" onChange={(event) => setProductName(event.target.value)} value={productName} />
                </Field>
                <Field label="类目">
                  <select className="input" onChange={(event) => setCategory(event.target.value as PromptCategory)} value={category}>
                    {categories.map((item) => (
                      <option key={item}>{item}</option>
                    ))}
                  </select>
                </Field>
              </div>

              <Field label="卖点">
                <textarea className="input min-h-24 resize-none py-3" onChange={(event) => setSellingPoints(event.target.value)} value={sellingPoints} />
              </Field>
              <Field label="目标人群">
                <input className="input" onChange={(event) => setTargetAudience(event.target.value)} value={targetAudience} />
              </Field>
            </Panel>

            <Panel title="视觉参数" description="控制画面风格、场景和输出数量。">
              <OptionRow label="视觉风格" options={visualStyles} value={visualStyle} onChange={setVisualStyle} />
              <OptionRow label="使用场景" options={scenes} value={scene} onChange={setScene} />
              <OptionRow label="输出数量" options={outputCounts.map(String)} value={String(outputCount)} onChange={(value) => setOutputCount(Number(value))} />
              <div className="rounded-lg bg-muted/60 p-4 text-sm leading-6 text-muted-foreground">
                当前配置：{promptMode === "generate" ? "生成提示词" : "反推提示词"} / {category} / {visualStyle} / {scene} / {outputCount} 条
              </div>
              <button
                className="primary-button h-11 w-full disabled:cursor-not-allowed disabled:opacity-70"
                disabled={isGenerating}
                onClick={generatePrompts}
                type="button"
              >
                {isGenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                {isGenerating ? "生成中..." : promptMode === "generate" ? "生成提示词" : "反推提示词"}
              </button>
            </Panel>
          </div>

          <Panel
            title="结果区"
            description={isGenerating ? "正在请求后端 AI 生成提示词，请稍等。" : `当前展示最近一次结果 · ${aiStatusLabel(generationMode, provider)}`}
          >
            {generationError ? (
              <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm leading-6 text-red-700">
                {generationError}
              </div>
            ) : null}
            {isGenerating ? (
              <LoadingState />
            ) : (
              <div className="space-y-4">
                <AiStatusNotice mode={generationMode} provider={provider} usage={usage} />
                {prompts.length ? prompts.map((item, index) => (
                  <PromptResult key={`${item.title}-${index}`} item={item} index={index} />
                )) : (
                  <div className="empty-state">
                    暂无生成结果，请先生成或从右侧历史中选择。
                  </div>
                )}
              </div>
            )}
          </Panel>
        </div>

        <div className="grid gap-3 section-card p-5 sm:grid-cols-2 xl:grid-cols-4">
          <CopyActionButton icon={<ClipboardCopy className="h-4 w-4" />} label="复制整套方案" value={formatAllPrompts(prompts)} />
          <ActionButton disabled={isGenerating} icon={<RefreshCw className="h-4 w-4" />} label="重新生成" onClick={generatePrompts} />
          <ActionButton icon={<Archive className="h-4 w-4" />} label={assetFeedback.label} onClick={savePromptsToAsset} />
          <Link
            className="secondary-button h-10 px-4"
            href="/content-factory"
          >
            <Layers3 className="h-4 w-4" />
            用于内容工厂
          </Link>
        </div>
      </div>

      <aside className="space-y-4 section-card p-5 xl:sticky xl:top-24 xl:self-start">
        <div>
          <h2 className="text-lg font-semibold text-foreground">提示词历史</h2>
          <p className="mt-1 text-sm text-muted-foreground">只显示当前登录用户最近 20 条。</p>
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
                {item.input_payload.mode === "reverse" ? "反推" : "生成"} · {item.input_payload.category} · {formatHistoryTime(item.created_at)}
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

function PromptResult({ item, index }: { item: PromptItem; index: number }) {
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-muted-foreground">提示词方案 {index + 1}</p>
          <h3 className="mt-2 text-base font-semibold leading-6 text-foreground">{safeText(item.title, "未命名提示词")}</h3>
        </div>
        <span className="status-badge"><ImageIcon className="h-3.5 w-3.5" />提示词资产</span>
      </div>
      <InfoBlock title="AI作图提示词" content={item.imagePrompt} />
      <InfoBlock title="负面提示词" content={item.negativePrompt} tone="amber" />
      <InfoBlock title="封面文案" content={item.coverText} />
      <ResultList title="分页结构" items={item.pageStructure} />
      <ResultList title="风格关键词" items={item.styleKeywords} compact />
      <VisualAnalysisBlock item={item} />
      <div className="grid gap-3 md:grid-cols-2">
        <InfoBlock title="拍摄角度" content={item.shootingAngle} />
        <InfoBlock title="构图建议" content={item.composition} />
        <InfoBlock title="色调建议" content={item.colorTone} />
        <InfoBlock title="适合用途" content={item.suitableFor} />
      </div>
      <ResultList title="合规提醒" items={item.complianceTips} tone="amber" />
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        <CopyActionButton icon={<ClipboardCopy className="h-4 w-4" />} label="复制提示词" value={item.imagePrompt} />
        <CopyActionButton icon={<ClipboardCopy className="h-4 w-4" />} label="复制整套方案" value={formatPrompt(item)} />
      </div>
    </article>
  );
}


function VisualAnalysisBlock({ item }: { item: PromptItem }) {
  const analysis = item.visualAnalysis ?? {};
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4">
      <p className="text-sm font-semibold text-foreground">????</p>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <InfoBlock title="????" content={analysis.visualStyle ?? safeList(item.styleKeywords).join(" / ")} />
        <InfoBlock title="??" content={analysis.composition ?? item.composition} />
        <InfoBlock title="??" content={analysis.colorTone ?? item.colorTone} />
        <InfoBlock title="????" content={analysis.shootingAngle ?? item.shootingAngle} />
        <InfoBlock title="????" content={analysis.textLayout ?? "????????????????????"} />
      </div>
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

function ModeButton({ active, icon, label, onClick }: { active: boolean; icon: React.ReactNode; label: string; onClick: () => void }) {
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

function OptionRow({ label, options, value, onChange }: { label: string; options: string[]; value: string; onChange: (value: string) => void }) {
  return (
    <div className="grid gap-2">
      <span className="text-sm font-medium text-foreground">{label}</span>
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
    </div>
  );
}

function LoadingState() {
  return (
    <div className="flex min-h-80 flex-col items-center justify-center rounded-lg border bg-muted/30 text-center">
      <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      <h3 className="mt-4 text-base font-semibold text-foreground">正在生成视觉提示词</h3>
      <p className="mt-2 text-sm text-muted-foreground">正在组织画面、构图、分页结构和合规提醒。</p>
    </div>
  );
}

function InfoBlock({ title, content, tone = "default" }: { title: string; content: string; tone?: "default" | "amber" }) {
  return (
    <div className={cn("rounded-xl border p-4 text-sm leading-6", tone === "amber" ? "border-amber-200 bg-amber-50 text-amber-900" : "border-slate-200 bg-white text-foreground")}>
      <p className="font-semibold">{title}</p>
      <p className={cn("mt-2 whitespace-pre-wrap", title.includes("AI") ? "rounded-lg bg-slate-950 p-3 font-mono text-xs leading-6 text-cyan-50" : "")}>{safeText(content)}</p>
    </div>
  );
}

function ResultList({ title, items, compact = false, tone = "default" }: { title: string; items: string[]; compact?: boolean; tone?: "default" | "amber" }) {
  return (
    <div className={cn("rounded-xl border p-4", tone === "amber" ? "border-amber-200 bg-amber-50 text-amber-900" : "border-slate-200 bg-white")}>
      <p className="text-sm font-semibold text-foreground">{title}</p>
      <div className={cn("mt-3", compact ? "flex flex-wrap gap-2" : "space-y-2")}>
        {safeList(items).map((item, index) => (
          <p key={`${title}-${index}-${item}`} className={cn("rounded-lg bg-slate-50 text-sm leading-6 text-foreground ring-1 ring-slate-200", compact ? "px-2 py-1" : "p-3")}>
            {item}
          </p>
        ))}
      </div>
    </div>
  );
}

function AiStatusNotice({ mode, provider, usage }: { mode: ProviderMode; provider: string; usage: Record<string, number | string> }) {
  if (mode === "mock") {
    return null;
  }

  const message =
    usage.fallbackReason === "provider_vision_unsupported"
      ? "当前模型暂不支持识图，已使用文字信息生成提示词"
      : aiStatusLabel(mode, provider);

  return (
    <div
      className={cn(
        "rounded-lg border p-3 text-sm leading-6",
        mode === "fallback_mock" ? "border-amber-200 bg-amber-50 text-amber-900" : "border-emerald-200 bg-emerald-50 text-emerald-800",
      )}
    >
      {message}
    </div>
  );
}

function ActionButton({ disabled = false, icon, label, onClick }: { disabled?: boolean; icon: React.ReactNode; label: string; onClick?: () => void }) {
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

function CopyActionButton({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  const feedback = useActionFeedback(label);

  async function handleCopy() {
    const copied = await copyToClipboard(value);
    feedback.showFeedback(copied ? COPY_SUCCESS_MESSAGE : COPY_FAILURE_MESSAGE);
  }

  return <ActionButton icon={icon} label={feedback.label} onClick={handleCopy} />;
}

function HistoryEmptyState() {
  return (
    <div className="empty-state">
      暂无历史
    </div>
  );
}

function historyTitle(record: PromptHistoryRecord) {
  return record.output_payload.prompts?.[0]?.title || record.input_payload.productName || "未命名提示词";
}

function formatAllPrompts(items: PromptItem[]) {
  return items.map(formatPrompt).join("\n\n---\n\n");
}

function formatPrompt(item: PromptItem) {
  const visualAnalysis = item.visualAnalysis ?? {};
  return formatCopySections([
    { title: "标题", content: item.title },
    { title: "AI作图提示词", content: item.imagePrompt },
    { title: "负面提示词", content: item.negativePrompt },
    { title: "封面文案", content: item.coverText },
    { title: "分页结构", content: item.pageStructure },
    { title: "风格关键词", content: item.styleKeywords },
    { title: "视觉风格", content: visualAnalysis.visualStyle },
    { title: "视觉构图", content: visualAnalysis.composition },
    { title: "视觉色调", content: visualAnalysis.colorTone },
    { title: "镜头角度", content: visualAnalysis.shootingAngle },
    { title: "文案布局", content: visualAnalysis.textLayout },
    { title: "拍摄角度", content: item.shootingAngle },
    { title: "构图建议", content: item.composition },
    { title: "色调建议", content: item.colorTone },
    { title: "适合用途", content: item.suitableFor },
    { title: "合规提醒", content: item.complianceTips },
  ]);
}
