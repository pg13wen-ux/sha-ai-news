"use client";

import { useEffect, useState } from "react";
import {
  Clock3,
  Copy,
  FileText,
  History,
  ImageUp,
  Link as LinkIcon,
  Loader2,
  PlusCircle,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  Video,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { COPY_FAILURE_MESSAGE, COPY_SUCCESS_MESSAGE, UPCOMING_FEATURE_MESSAGE, useActionFeedback } from "@/lib/action-feedback";
import { apiClient } from "@/lib/api-client";
import { AiHistoryRecord, AiHistoryResponse, formatHistoryTime } from "@/lib/ai-history";
import { aiStatusLabel, friendlyAiError, safeList, safeText } from "@/lib/ai-ui";
import { createAsset } from "@/lib/assets";
import { useAuth } from "@/lib/auth-context";
import { copyToClipboard, formatCopySections } from "@/lib/clipboard";

import data from "./content-factory-data.json";
import { shouldShowFashionOptions } from "./content-factory-rules.mjs";

type InputMode = "link" | "info" | "image";
type ContentType = "imageText" | "video";
type ApiContentType = "article" | "video";
type GeneratedItem = {
  id: string;
  title: string;
  contentType: ApiContentType;
  template: string;
  tone: string;
  ctaStrength: string;
  coverTitle?: string | null;
  pages?: string[] | null;
  hook?: string | null;
  shots?: string[] | null;
  voiceover?: string | null;
  subtitles?: string[] | null;
  cta: string;
  complianceTips: string[];
};
type GenerateResponse = {
  generatedItems: GeneratedItem[];
  usage: Record<string, number | string>;
  mode: "mock" | "ai" | "fallback_mock";
  provider?: string;
  model?: string;
};
type ContentGenerateInput = {
  productName: string;
  category: string;
  sellingPoints: string;
  targetAudience: string;
  contentType: ApiContentType;
  template: string;
  tone: string;
  ctaStrength: string;
  count: number;
};
type ContentHistoryRecord = AiHistoryRecord<ContentGenerateInput, GenerateResponse>;

const categoryOptions = ["女装", "男装", "美妆", "家居", "数码"];
const quantityOptions = [1, 3, 5, 10];
const toneOptions = ["种草", "促单", "测评", "情绪共鸣", "专业推荐"];
const ctaOptions = ["弱", "中", "强"];

const contentTypeLabel = {
  imageText: "图文内容",
  video: "短视频脚本",
};

const initialGeneratedItems: GeneratedItem[] = data.mockResults.imageText.pages.map((page, index) => ({
  id: `local-article-${index + 1}`,
  title: index === 0 ? data.mockResults.imageText.coverTitle : `图文内容 ${index + 1}`,
  contentType: "article",
  template: data.history[0].template,
  tone: "种草",
  ctaStrength: "中",
  coverTitle: data.mockResults.imageText.coverTitle,
  pages: [page],
  cta: data.mockResults.imageText.cta,
  complianceTips: ["避免绝对化表达。", "体验描述以商品真实信息为准。"],
}));

export function ContentFactoryPage() {
  const { refreshUser } = useAuth();
  const [inputMode, setInputMode] = useState<InputMode>("info");
  const [contentType, setContentType] = useState<ContentType>("imageText");
  const [category, setCategory] = useState("女装");
  const [productName, setProductName] = useState("女装高腰阔腿裤");
  const [price, setPrice] = useState("89");
  const [sellingPoint, setSellingPoint] = useState("高腰显腿长，垂感好，通勤日常都能穿");
  const [audience, setAudience] = useState("小个子女生、通勤上班族");
  const [productLink, setProductLink] = useState("https://douyin.com/product/xxx");
  const [template, setTemplate] = useState(data.imageTextTemplates[0]);
  const [fashionStyle, setFashionStyle] = useState("小个子");
  const [persona, setPersona] = useState("穿搭博主");
  const [scene, setScene] = useState("通勤");
  const [quantity, setQuantity] = useState(3);
  const [tone, setTone] = useState("种草");
  const [cta, setCta] = useState("中");
  const [isGenerating, setIsGenerating] = useState(false);
  const [resultType, setResultType] = useState<ApiContentType>("article");
  const [generatedItems, setGeneratedItems] = useState<GeneratedItem[]>(initialGeneratedItems);
  const [generationMode, setGenerationMode] = useState<"mock" | "ai" | "fallback_mock">("mock");
  const [provider, setProvider] = useState("mock");
  const [generationError, setGenerationError] = useState("");
  const [activeHistoryId, setActiveHistoryId] = useState("");
  const [historyRecords, setHistoryRecords] = useState<ContentHistoryRecord[]>([]);
  const copyFeedback = useActionFeedback("复制");
  const batchFeedback = useActionFeedback("加入批量任务");
  const assetFeedback = useActionFeedback("保存到素材库");

  const templates = contentType === "imageText" ? data.imageTextTemplates : data.videoTemplates;
  const showFashionOptions = shouldShowFashionOptions(category);

  useEffect(() => {
    void loadHistoryRecords();
  }, []);

  async function loadHistoryRecords() {
    try {
      const response = await apiClient.get<AiHistoryResponse<ContentGenerateInput, GenerateResponse>>("/api/content/history");
      setHistoryRecords(response.data.records);
    } catch {
      setHistoryRecords([]);
    }
  }

  function clearInputs() {
    setProductName("");
    setPrice("");
    setSellingPoint("");
    setAudience("");
    setProductLink("");
  }

  function changeContentType(nextType: ContentType) {
    setContentType(nextType);
    setTemplate(nextType === "imageText" ? data.imageTextTemplates[0] : data.videoTemplates[0]);
  }

  async function generateContent() {
    setIsGenerating(true);
    setGenerationError("");

    try {
      const response = await apiClient.post<GenerateResponse>("/api/content/generate", {
        productName: productName || "未命名商品",
        category,
        sellingPoints: sellingPoint,
        targetAudience: audience,
        contentType: contentType === "imageText" ? "article" : "video",
        template,
        tone,
        ctaStrength: cta,
        count: quantity,
      });

      setResultType(contentType === "imageText" ? "article" : "video");
      setGeneratedItems(response.data.generatedItems ?? []);
      setGenerationMode(response.data.mode);
      setProvider(response.data.provider ?? String(response.data.usage.provider ?? "mock"));
      setActiveHistoryId("");
      await refreshUser();
      await loadHistoryRecords();
    } catch (error) {
      setGenerationError(friendlyAiError(error, "生成"));
    } finally {
      setIsGenerating(false);
    }
  }

  function loadHistory(historyId: string) {
    const record = historyRecords.find((historyItem) => historyItem.id === historyId);

    if (record) {
      const resultType = record.input_payload.contentType ?? record.output_payload.generatedItems?.[0]?.contentType ?? "article";
      setActiveHistoryId(record.id);
      setResultType(resultType);
      setContentType(resultType === "article" ? "imageText" : "video");
      setTemplate(record.input_payload.template ?? data.imageTextTemplates[0]);
      setCategory(record.input_payload.category ?? "女装");
      setProductName(record.input_payload.productName ?? "");
      setSellingPoint(record.input_payload.sellingPoints ?? "");
      setAudience(record.input_payload.targetAudience ?? "");
      setTone(record.input_payload.tone ?? "种草");
      setCta(record.input_payload.ctaStrength ?? "中");
      setQuantity(record.input_payload.count ?? 1);
      setGeneratedItems(record.output_payload.generatedItems ?? []);
      setGenerationMode(record.mode);
      setProvider(record.provider);
      setGenerationError("");
      return;
    }

    return;
  }

  async function copyCurrentResult() {
    const copied = await copyToClipboard(formatGeneratedItems(generatedItems));
    copyFeedback.showFeedback(copied ? COPY_SUCCESS_MESSAGE : COPY_FAILURE_MESSAGE);
  }

  function showUpcomingFeature() {
    batchFeedback.showFeedback(UPCOMING_FEATURE_MESSAGE);
  }

  async function saveCurrentResultToAsset() {
    try {
      await createAsset({
        title: generatedItems[0]?.title || `${productName || "未命名商品"}内容`,
        assetType: "content",
        category,
        tags: [contentTypeLabel[contentType], tone, template],
        source: "内容工厂",
        contentPayload: { generatedItems, productName, category, sellingPoint, audience, resultType },
        summary: generatedItems[0]?.coverTitle || generatedItems[0]?.hook || generatedItems[0]?.title || "内容工厂生成结果",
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
            <p className="text-sm font-medium text-muted-foreground">抖货AI 核心模块</p>
            <h1 className="mt-2 text-2xl font-semibold tracking-normal text-foreground sm:text-3xl">
                内容工厂
            </h1>
              <p className="mt-3 text-sm leading-6 text-muted-foreground sm:text-base">
                为图文带货和短视频带货快速生成高转化内容
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <button
                className="secondary-button h-10 px-4"
                onClick={clearInputs}
                type="button"
              >
                <Trash2 className="h-4 w-4" />
                清空输入
              </button>
              <button className="primary-button px-4">
                <History className="h-4 w-4" />
                查看历史
              </button>
            </div>
          </div>
        </div>

        <div className="grid gap-6 2xl:grid-cols-[0.95fr_1.05fr]">
          <div className="space-y-6">
            <Panel title="商品输入" description="选择一种方式录入商品基础信息。">
              <SegmentedTabs
                options={[
                  { value: "link", label: "商品链接", icon: <LinkIcon className="h-4 w-4" /> },
                  { value: "info", label: "商品信息", icon: <FileText className="h-4 w-4" /> },
                  { value: "image", label: "上传商品图", icon: <ImageUp className="h-4 w-4" /> },
                ]}
                value={inputMode}
                onChange={(value) => setInputMode(value as InputMode)}
              />

              {inputMode === "link" ? (
                <Field label="商品链接">
                  <input
                    className="input"
                    onChange={(event) => setProductLink(event.target.value)}
                    placeholder="https://douyin.com/product/xxx"
                    value={productLink}
                  />
                </Field>
              ) : null}

              {inputMode === "info" ? (
                <div className="grid gap-4">
                  <Field label="商品名称">
                    <input className="input" onChange={(event) => setProductName(event.target.value)} value={productName} />
                  </Field>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="类目">
                      <select className="input" onChange={(event) => setCategory(event.target.value)} value={category}>
                        {categoryOptions.map((option) => (
                          <option key={option}>{option}</option>
                        ))}
                      </select>
                    </Field>
                    <Field label="价格">
                      <input className="input" onChange={(event) => setPrice(event.target.value)} value={price} />
                    </Field>
                  </div>
                  <Field label="核心卖点">
                    <textarea
                      className="input min-h-24 resize-none py-3"
                      onChange={(event) => setSellingPoint(event.target.value)}
                      value={sellingPoint}
                    />
                  </Field>
                  <Field label="目标人群">
                    <input className="input" onChange={(event) => setAudience(event.target.value)} value={audience} />
                  </Field>
                </div>
              ) : null}

              {inputMode === "image" ? (
                <div className="rounded-lg border border-dashed bg-muted/40 p-8 text-center">
                  <ImageUp className="mx-auto h-8 w-8 text-muted-foreground" />
                  <h3 className="mt-4 text-sm font-semibold text-foreground">上传商品图（mock）</h3>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">
                    后续可接入图片识别商品信息；当前仅保留上传入口。
                  </p>
                </div>
              ) : null}
            </Panel>

            <Panel title="内容类型选择" description="选择内容形态和生成模板。">
              <div className="grid gap-3 sm:grid-cols-2">
                <ChoiceCard
                  active={contentType === "imageText"}
                  icon={<FileText className="h-5 w-5" />}
                  label="图文内容"
                  onClick={() => changeContentType("imageText")}
                />
                <ChoiceCard
                  active={contentType === "video"}
                  icon={<Video className="h-5 w-5" />}
                  label="短视频脚本"
                  onClick={() => changeContentType("video")}
                />
              </div>
              <OptionPills options={templates} value={template} onChange={setTemplate} />
            </Panel>

            {showFashionOptions ? (
              <Panel title="服饰专项参数" description="男装/女装内容会额外考虑风格、人设和场景。">
                <OptionRow label="风格" options={data.fashionStyles} value={fashionStyle} onChange={setFashionStyle} />
                <OptionRow label="人设" options={data.personas} value={persona} onChange={setPersona} />
                <OptionRow label="内容场景" options={data.scenes} value={scene} onChange={setScene} />
              </Panel>
            ) : null}
          </div>

          <div className="space-y-6">
            <Panel title="生成参数" description="控制生成数量、语气和成交引导强度。">
              <OptionRow
                label="内容数量"
                options={quantityOptions.map(String)}
                value={String(quantity)}
                onChange={(value) => setQuantity(Number(value))}
              />
              <OptionRow label="语气" options={toneOptions} value={tone} onChange={setTone} />
              <OptionRow label="CTA强度" options={ctaOptions} value={cta} onChange={setCta} />
              <div className="rounded-lg bg-muted/60 p-4 text-sm leading-6 text-muted-foreground">
                当前参数：{category} / {contentTypeLabel[contentType]} / {template} / {quantity} 条 / {tone} / CTA {cta}
              </div>
              <button
                className="primary-button h-11 w-full disabled:cursor-not-allowed disabled:opacity-70"
                disabled={isGenerating}
                onClick={generateContent}
                type="button"
              >
                {isGenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                {isGenerating ? "生成中..." : "生成内容"}
              </button>
            </Panel>

            <Panel
              title="结果区"
              description={
                isGenerating
                  ? "正在请求后端生成接口，请稍等。"
                  : `当前展示最近一次生成结果 · ${aiStatusLabel(generationMode, provider)}`
              }
            >
              {generationError ? (
                <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm leading-6 text-red-700">
                  {generationError}
                </div>
              ) : null}
              {isGenerating ? (
                <div className="flex min-h-80 flex-col items-center justify-center rounded-lg border bg-muted/30 text-center">
                  <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                  <h3 className="mt-4 text-base font-semibold text-foreground">正在生成高转化内容</h3>
                  <p className="mt-2 text-sm text-muted-foreground">正在分析商品卖点、内容模板和目标人群。</p>
                </div>
              ) : (
                <>
                  <AiStatusNotice mode={generationMode} provider={provider} />
                  <GeneratedItemsResult items={generatedItems} resultType={resultType} />
                </>
              )}
              <div className="mt-4 grid gap-2 sm:grid-cols-4">
                <ResultButton icon={<Copy className="h-4 w-4" />} label={copyFeedback.label} onClick={copyCurrentResult} />
                <ResultButton disabled={isGenerating} icon={<RefreshCw className="h-4 w-4" />} label="重新生成" onClick={generateContent} />
                <ResultButton icon={<PlusCircle className="h-4 w-4" />} label={batchFeedback.label} onClick={showUpcomingFeature} />
                <ResultButton icon={<Save className="h-4 w-4" />} label={assetFeedback.label} onClick={saveCurrentResultToAsset} />
              </div>
            </Panel>
          </div>
        </div>
      </div>

      <aside className="space-y-4 section-card p-5 xl:sticky xl:top-24 xl:self-start">
        <div>
          <h2 className="text-lg font-semibold text-foreground">最近生成内容</h2>
          <p className="mt-1 text-sm text-muted-foreground">点击历史记录可恢复生成结果。</p>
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
                {item.input_payload.contentType === "video" ? "短视频脚本" : "图文内容"} · {item.mode === "ai" ? "AI" : "备用"} · {formatHistoryTime(item.created_at)}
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

function historyTitle(record: ContentHistoryRecord) {
  const firstItem = record.output_payload.generatedItems?.[0];
  return firstItem?.title || record.input_payload.productName || "未命名内容";
}

function AiStatusNotice({ mode, provider }: { mode: GenerateResponse["mode"]; provider: string }) {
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
  options: { value: string; label: string; icon: React.ReactNode }[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="grid gap-2 rounded-lg bg-muted p-1 sm:grid-cols-3">
      {options.map((option) => (
        <button
          key={option.value}
          className={cn(
            "inline-flex h-10 items-center justify-center gap-2 rounded-md px-3 text-sm font-medium transition-colors",
            value === option.value ? "bg-white text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
          )}
          onClick={() => onChange(option.value)}
          type="button"
        >
          {option.icon}
          {option.label}
        </button>
      ))}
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

function OptionPills({
  options,
  value,
  onChange,
}: {
  options: string[];
  value: string;
  onChange: (value: string) => void;
}) {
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

function GeneratedItemsResult({ items, resultType }: { items: GeneratedItem[]; resultType: ApiContentType }) {
  const safeItems = items.length ? items : [];

  return (
    <div className="space-y-4">
      {safeItems.map((item, index) => (
        <article key={item.id || `${item.title}-${index}`} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                {resultType === "article" ? `图文内容 ${index + 1}` : `短视频脚本 ${index + 1}`}
              </p>
              <h3 className="mt-2 text-base font-semibold leading-6 text-foreground">{safeText(item.title, "未命名内容")}</h3>
            </div>
            <span className="status-badge">
              {item.contentType === "article" ? "图文" : "视频"}
            </span>
          </div>
          {item.contentType === "article" ? <ArticleResult item={item} /> : <VideoStructuredResult item={item} />}
          <p className="mt-4 rounded-lg border bg-emerald-50 p-3 text-sm leading-6 text-emerald-800">
            CTA：{safeText(item.cta, "暂无 CTA")}
          </p>
          <ComplianceTips tips={item.complianceTips ?? []} />
        </article>
      ))}
      {!safeItems.length ? (
        <div className="empty-state">暂无生成结果，请重试。</div>
      ) : null}
    </div>
  );
}

function ArticleResult({ item }: { item: GeneratedItem }) {
  return (
    <div className="mt-4 space-y-3">
      <div className="rounded-xl border border-slate-800 bg-slate-950 p-5 text-white shadow-lg shadow-slate-950/10">
        <p className="text-xs font-medium text-white/60">封面标题</p>
        <h4 className="mt-2 text-base font-semibold leading-6">{safeText(item.coverTitle || item.title, "暂无封面标题")}</h4>
      </div>
      {safeList(item.pages, "暂无分页内容").map((page, index) => (
        <div key={`${item.id}-page-${index}`} className="rounded-xl border border-slate-200 bg-slate-50/80 p-4">
          <p className="text-xs font-medium text-muted-foreground">第 {index + 1} 页</p>
          <p className="mt-2 text-sm leading-6 text-foreground">{page}</p>
        </div>
      ))}
    </div>
  );
}

function VideoStructuredResult({ item }: { item: GeneratedItem }) {
  return (
    <div className="mt-4 space-y-3">
      <div className="rounded-xl border border-slate-800 bg-slate-950 p-5 text-white shadow-lg shadow-slate-950/10">
        <p className="text-xs font-medium text-white/60">Hook</p>
        <h4 className="mt-2 text-base font-semibold leading-6">{safeText(item.hook || item.title, "暂无 Hook")}</h4>
      </div>
      <ResultList title="镜头建议" items={item.shots ?? []} />
      <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4">
        <p className="text-xs font-medium text-muted-foreground">口播文案</p>
        <p className="mt-2 text-sm leading-6 text-foreground">{safeText(item.voiceover)}</p>
      </div>
      <ResultList title="字幕文案" items={item.subtitles ?? []} />
    </div>
  );
}

function ResultList({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4">
      <p className="text-xs font-medium text-muted-foreground">{title}</p>
      <div className="mt-2 space-y-2">
        {safeList(items).map((item, index) => (
          <p key={`${title}-${index}-${item}`} className="rounded-lg bg-white p-3 text-sm leading-6 text-foreground ring-1 ring-slate-200">
            {item}
          </p>
        ))}
      </div>
    </div>
  );
}

function ComplianceTips({ tips }: { tips: string[] }) {
  return (
    <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-800">
      <p className="font-medium">合规提醒</p>
      <ul className="mt-2 list-inside list-disc space-y-1">
        {safeList(tips, "暂无合规提醒").map((tip, index) => (
          <li key={`tip-${index}-${tip}`}>{tip}</li>
        ))}
      </ul>
    </div>
  );
}

function ResultButton({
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
      className="secondary-button h-10 px-3 disabled:cursor-not-allowed disabled:opacity-70"
      disabled={disabled}
      onClick={onClick}
      type="button"
    >
      {icon}
      {label}
    </button>
  );
}

function formatGeneratedItems(items: GeneratedItem[]) {
  return items
    .map((item, index) =>
      formatCopySections([
        { title: `标题 ${index + 1}`, content: item.title },
        { title: "封面标题", content: item.coverTitle },
        { title: "分页内容", content: item.pages },
        { title: "Hook", content: item.hook },
        { title: "镜头建议", content: item.shots },
        { title: "口播文案", content: item.voiceover },
        { title: "字幕文案", content: item.subtitles },
        { title: "CTA", content: item.cta },
        { title: "合规提醒", content: item.complianceTips },
      ]),
    )
    .join("\n\n---\n\n");
}
