"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Archive,
  ClipboardCopy,
  Clock3,
  FileText,
  History,
  ImageUp,
  Loader2,
  PlusCircle,
  Save,
  Shirt,
  Sparkles,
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

import data from "./outfit-assistant-data.json";

type OutfitItem = {
  title: string;
  coreItem: string;
  recommendedItems: string[];
  targetPeople: string;
  scenario: string;
  outfitReason: string;
  sellingPoints: string;
  articleCoverText: string;
  videoHook: string;
  cta: string;
  complianceTips: string[];
};
type FitAdvice = {
  fit: string;
  length: string;
  color: string;
  avoidTips: string[];
};
type OutfitGenerateResponse = {
  outfits: OutfitItem[];
  fitAdvice: FitAdvice;
  usage: Record<string, number | string>;
  mode: "mock" | "ai" | "fallback_mock";
  provider: string;
  model: string;
};
type OutfitGenerateInput = {
  productName: string;
  category: string;
  sellingPoints: string;
  price: string;
  gender: string;
  heightRange: string;
  bodyType: string;
  style: string;
  scene: string;
  generationMode: string;
};
type OutfitHistoryRecord = AiHistoryRecord<OutfitGenerateInput, OutfitGenerateResponse>;

const initialOutfits: OutfitItem[] = data.plans.map((plan) => ({
  title: plan.title,
  coreItem: plan.heroItem,
  recommendedItems: plan.items,
  targetPeople: plan.audience,
  scenario: plan.scene,
  outfitReason: plan.reason,
  sellingPoints: plan.sellingPoint,
  articleCoverText: plan.coverCopy,
  videoHook: plan.videoHook,
  cta: plan.cta,
  complianceTips: ["不虚构材质、品牌、销量，不做身材羞辱表达。"],
}));

const initialFitAdvice: FitAdvice = {
  fit: data.fitAdvice.silhouette,
  length: data.fitAdvice.length,
  color: data.fitAdvice.color,
  avoidTips: [data.fitAdvice.warning],
};

export function OutfitAssistantPage() {
  const { refreshUser } = useAuth();
  const [productName, setProductName] = useState("女装高腰阔腿裤");
  const [category, setCategory] = useState("女装");
  const [sellingPoint, setSellingPoint] = useState("高腰显腿长，垂感好，遮胯不拖沓");
  const [price, setPrice] = useState("89");
  const [gender, setGender] = useState("女");
  const [height, setHeight] = useState("150-160");
  const [bodyType, setBodyType] = useState("小个子");
  const [style, setStyle] = useState("通勤");
  const [scene, setScene] = useState("上班");
  const [mode, setMode] = useState("一衣多穿");
  const [isGenerating, setIsGenerating] = useState(false);
  const [outfits, setOutfits] = useState<OutfitItem[]>(initialOutfits);
  const [fitAdvice, setFitAdvice] = useState<FitAdvice>(initialFitAdvice);
  const [generationMode, setGenerationMode] = useState<OutfitGenerateResponse["mode"]>("mock");
  const [provider, setProvider] = useState("mock");
  const [generationError, setGenerationError] = useState("");
  const [activeHistoryId, setActiveHistoryId] = useState("");
  const [historyRecords, setHistoryRecords] = useState<OutfitHistoryRecord[]>([]);
  const [version, setVersion] = useState(1);
  const copyFeedback = useActionFeedback("复制方案");
  const batchFeedback = useActionFeedback("加入批量任务");
  const assetFeedback = useActionFeedback("保存到素材库");


  useEffect(() => {
    void loadHistoryRecords();
  }, []);

  async function loadHistoryRecords() {
    try {
      const response = await apiClient.get<AiHistoryResponse<OutfitGenerateInput, OutfitGenerateResponse>>("/api/outfit/history");
      setHistoryRecords(response.data.records);
    } catch {
      setHistoryRecords([]);
    }
  }

  async function generateOutfit() {
    setIsGenerating(true);
    setGenerationError("");

    try {
      const response = await apiClient.post<OutfitGenerateResponse>("/api/outfit/generate", {
        productName,
        category,
        sellingPoints: sellingPoint,
        price,
        gender,
        heightRange: height,
        bodyType,
        style,
        scene,
        generationMode: mode,
      });

      setOutfits(response.data.outfits ?? []);
      setFitAdvice(response.data.fitAdvice ?? initialFitAdvice);
      setGenerationMode(response.data.mode);
      setProvider(response.data.provider);
      setActiveHistoryId("");
      setIsGenerating(false);
      setVersion((current) => current + 1);
      await refreshUser();
      await loadHistoryRecords();
    } catch (error) {
      setGenerationError(friendlyAiError(error, "搭配方案生成"));
      setIsGenerating(false);
    }
  }

  function loadHistory(historyId: string) {
    const record = historyRecords.find((historyItem) => historyItem.id === historyId);

    if (record) {
      setActiveHistoryId(record.id);
      setProductName(record.input_payload.productName ?? "");
      setCategory(record.input_payload.category ?? "女装");
      setSellingPoint(record.input_payload.sellingPoints ?? "");
      setPrice(record.input_payload.price ?? "");
      setGender(record.input_payload.gender ?? "女");
      setHeight(record.input_payload.heightRange ?? "150-160");
      setBodyType(record.input_payload.bodyType ?? "小个子");
      setStyle(record.input_payload.style ?? "通勤");
      setScene(record.input_payload.scene ?? "上班");
      setMode(record.input_payload.generationMode ?? "一衣多穿");
      setOutfits(record.output_payload.outfits ?? []);
      setFitAdvice(record.output_payload.fitAdvice ?? initialFitAdvice);
      setGenerationMode(record.mode);
      setProvider(record.provider);
      setGenerationError("");
      setVersion((current) => current + 1);
      return;
    }

    return;
  }

  async function copyCurrentOutfits() {
    const copied = await copyToClipboard(formatOutfitResult(outfits, fitAdvice));
    copyFeedback.showFeedback(copied ? COPY_SUCCESS_MESSAGE : COPY_FAILURE_MESSAGE);
  }

  function showBatchUpcoming() {
    batchFeedback.showFeedback(UPCOMING_FEATURE_MESSAGE);
  }

  async function saveCurrentOutfitToAsset() {
    try {
      await createAsset({
        title: outfits[0]?.title || `${productName}搭配方案`,
        assetType: "outfit",
        category,
        tags: [style, scene, bodyType],
        source: "搭配助手",
        contentPayload: { outfits, fitAdvice, productName, category, sellingPoint, price, gender, height, bodyType, style, scene },
        summary: outfits[0]?.articleCoverText || outfits[0]?.videoHook || "搭配方案",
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
              <p className="text-sm font-medium text-muted-foreground">抖货AI 服饰增长工具</p>
              <h1 className="mt-2 text-2xl font-semibold tracking-normal text-foreground sm:text-3xl">
                搭配助手
              </h1>
              <p className="mt-3 text-sm leading-6 text-muted-foreground sm:text-base">
                基于单品、身材、人设和场景生成可带货的穿搭方案
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <button className="secondary-button h-10 px-4">
                <ImageUp className="h-4 w-4" />
                上传单品图
              </button>
              <button className="primary-button px-4">
                <History className="h-4 w-4" />
                查看搭配历史
              </button>
            </div>
          </div>
        </div>

        <div className="grid gap-6 2xl:grid-cols-[0.92fr_1.08fr]">
          <div className="space-y-6">
            <Panel title="输入区" description="录入单品信息，后续可接入图片识别；当前调用后端 AI 生成。">
              <div className="rounded-lg border border-dashed bg-muted/40 p-6 text-center">
                <ImageUp className="mx-auto h-8 w-8 text-muted-foreground" />
                <h3 className="mt-3 text-sm font-semibold text-foreground">上传单品图</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">当前仅展示上传入口，不做真实识别。</p>
              </div>
              <Field label="商品名称">
                <input className="input" onChange={(event) => setProductName(event.target.value)} value={productName} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="类目">
                  <select className="input" onChange={(event) => setCategory(event.target.value)} value={category}>
                    {data.categories.map((option) => (
                      <option key={option}>{option}</option>
                    ))}
                  </select>
                </Field>
                <Field label="价格">
                  <input className="input" onChange={(event) => setPrice(event.target.value)} value={price} />
                </Field>
              </div>
              <Field label="商品卖点">
                <textarea
                  className="input min-h-24 resize-none py-3"
                  onChange={(event) => setSellingPoint(event.target.value)}
                  value={sellingPoint}
                />
              </Field>
            </Panel>

            <Panel title="搭配参数" description="结合身材、人设和场景，生成更适合带货表达的搭配。">
              <OptionRow label="性别" options={data.genders} value={gender} onChange={setGender} />
              <OptionRow label="身高区间" options={data.heights} value={height} onChange={setHeight} />
              <OptionRow label="体型" options={data.bodyTypes} value={bodyType} onChange={setBodyType} />
              <OptionRow label="风格" options={data.styles} value={style} onChange={setStyle} />
              <OptionRow label="场景" options={data.scenes} value={scene} onChange={setScene} />
            </Panel>

            <Panel title="生成模式" description="选择输出更偏搭配、内容方案还是试穿脚本。">
              <OptionPills options={data.modes} value={mode} onChange={setMode} />
              <div className="rounded-lg bg-muted/60 p-4 text-sm leading-6 text-muted-foreground">
                当前配置：{productName || "未填写商品"} / {category} / {gender} / {height} / {bodyType} / {style} / {scene} / {mode}
              </div>
              <button
                className="primary-button h-11 w-full disabled:cursor-not-allowed disabled:opacity-70"
                disabled={isGenerating}
                onClick={generateOutfit}
                type="button"
              >
                {isGenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                {isGenerating ? "生成中..." : "生成搭配方案"}
              </button>
            </Panel>
          </div>

          <div className="space-y-6">
            <Panel
              title="搭配结果"
              description={`当前历史：$???? · 第 ${version} 次 · ${aiStatusLabel(generationMode, provider)}`}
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
                  <AiStatusNotice mode={generationMode} provider={provider} />
                  {outfits.map((plan, index) => (
                    <article key={`${plan.title}-${index}`} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-xs font-medium text-muted-foreground">搭配方案</p>
                          <h3 className="mt-1 text-base font-semibold text-foreground">{safeText(plan.title, "未命名搭配方案")}</h3>
                        </div>
                        <span className="status-badge"><Shirt className="h-3.5 w-3.5" />搭配方案</span>
                      </div>
                      <div className="mt-4 grid gap-3 sm:grid-cols-2">
                        <InfoItem label="核心单品" value={plan.coreItem} />
                        <InfoItem label="适合场景" value={plan.scenario} />
                        <InfoItem label="推荐搭配单品" value={safeList(plan.recommendedItems, "暂无推荐单品").join(" / ")} />
                        <InfoItem label="适合人群" value={plan.targetPeople} />
                      </div>
                      <InfoBlock title="穿搭理由" content={plan.outfitReason} />
                      <InfoBlock title="带货卖点" content={plan.sellingPoints} tone="green" />
                      <div className="mt-3 grid gap-3 lg:grid-cols-3">
                        <MiniCopy label="图文封面文案" value={plan.articleCoverText} />
                        <MiniCopy label="短视频 Hook" value={plan.videoHook} />
                        <MiniCopy label="CTA" value={plan.cta} />
                      </div>
                      <InfoBlock title="合规提醒" content={safeList(plan.complianceTips, "暂无合规提醒").join("；")} />
                    </article>
                  ))}
                  {!outfits.length ? (
                    <div className="empty-state">
                      暂无搭配方案，请重试。
                    </div>
                  ) : null}
                </div>
              )}
            </Panel>

            <Panel title="身材适配建议" description="帮助达人把搭配理由讲清楚，降低用户决策成本。">
              <div className="grid gap-3 sm:grid-cols-2">
                <AdviceCard label="版型建议" value={fitAdvice.fit} />
                <AdviceCard label="长度建议" value={fitAdvice.length} />
                <AdviceCard label="颜色建议" value={fitAdvice.color} />
                <AdviceCard label="避雷提醒" value={safeList(fitAdvice.avoidTips, "暂无避雷提醒").join("；")} warning />
              </div>
            </Panel>
          </div>
        </div>

        <BottomActions
          assetLabel={assetFeedback.label}
          batchLabel={batchFeedback.label}
          copyLabel={copyFeedback.label}
          onCopy={copyCurrentOutfits}
          onSaveAsset={saveCurrentOutfitToAsset}
          onStartBatch={showBatchUpcoming}
        />
      </div>

      <aside className="space-y-4 section-card p-5 xl:sticky xl:top-24 xl:self-start">
        <div>
          <h2 className="text-lg font-semibold text-foreground">搭配历史</h2>
          <p className="mt-1 text-sm text-muted-foreground">点击恢复搭配方案。</p>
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
                {item.input_payload.generationMode} · {item.input_payload.scene} · {formatHistoryTime(item.created_at)}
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

function historyTitle(record: OutfitHistoryRecord) {
  return record.output_payload.outfits?.[0]?.title || record.input_payload.productName || "未命名搭配";
}

function AiStatusNotice({ mode, provider }: { mode: OutfitGenerateResponse["mode"]; provider: string }) {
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

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="grid gap-2">
      <span className="text-sm font-medium text-foreground">{label}</span>
      {children}
    </label>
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

function LoadingState() {
  return (
    <div className="flex min-h-96 flex-col items-center justify-center rounded-lg border bg-muted/30 text-center">
      <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      <h3 className="mt-4 text-base font-semibold text-foreground">正在生成搭配方案</h3>
      <p className="mt-2 text-sm text-muted-foreground">正在组合单品、身材适配点和带货表达。</p>
    </div>
  );
}

function InfoItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md bg-white p-3">
      <p className="text-xs font-semibold text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm leading-6 text-foreground">{safeText(value)}</p>
    </div>
  );
}

function InfoBlock({ title, content, tone = "default" }: { title: string; content: string; tone?: "default" | "green" }) {
  return (
    <div className={cn("mt-3 rounded-md border p-3 text-sm leading-6", tone === "green" ? "bg-emerald-50 text-emerald-800" : "bg-white text-foreground")}>
      <p className="font-semibold">{title}</p>
      <p className="mt-1">{safeText(content)}</p>
    </div>
  );
}

function MiniCopy({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border bg-white p-3">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-2 text-sm leading-6 text-foreground">{safeText(value)}</p>
    </div>
  );
}

function AdviceCard({ label, value, warning = false }: { label: string; value: string; warning?: boolean }) {
  return (
    <div className={cn("rounded-xl border p-4 text-sm leading-6", warning ? "border-amber-200 bg-amber-50 text-amber-900" : "border-slate-200 bg-slate-50/80 text-foreground")}>
      <p className="font-semibold">{label}</p>
      <p className="mt-2">{safeText(value)}</p>
    </div>
  );
}

function BottomActions({
  assetLabel,
  batchLabel,
  copyLabel,
  onCopy,
  onSaveAsset,
  onStartBatch,
}: {
  assetLabel: string;
  batchLabel: string;
  copyLabel: string;
  onCopy: () => void;
  onSaveAsset: () => void;
  onStartBatch: () => void;
}) {
  return (
    <div className="grid gap-3 section-card p-5 sm:grid-cols-2 xl:grid-cols-5">
      <ActionButton icon={<ClipboardCopy className="h-4 w-4" />} label={copyLabel} onClick={onCopy} />
      <Link
        className="secondary-button h-10 px-4"
        href="/content-factory"
      >
        <FileText className="h-4 w-4" />
        生成图文内容
      </Link>
      <Link
        className="secondary-button h-10 px-4"
        href="/content-factory"
      >
        <Video className="h-4 w-4" />
        生成短视频脚本
      </Link>
      <ActionButton icon={<Archive className="h-4 w-4" />} label={batchLabel} onClick={onStartBatch} />
      <ActionButton icon={<Save className="h-4 w-4" />} label={assetLabel} onClick={onSaveAsset} />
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

function formatOutfitResult(outfits: OutfitItem[], fitAdvice: FitAdvice) {
  const outfitText = outfits
    .map((item, index) =>
      formatCopySections([
        { title: `搭配方案 ${index + 1}`, content: item.title },
        { title: "核心单品", content: item.coreItem },
        { title: "推荐搭配单品", content: item.recommendedItems },
        { title: "适合人群", content: item.targetPeople },
        { title: "场景", content: item.scenario },
        { title: "穿搭理由", content: item.outfitReason },
        { title: "带货卖点", content: item.sellingPoints },
        { title: "图文封面文案", content: item.articleCoverText },
        { title: "短视频 Hook", content: item.videoHook },
        { title: "CTA", content: item.cta },
        { title: "合规提醒", content: item.complianceTips },
      ]),
    )
    .join("\n\n---\n\n");

  return `${outfitText}\n\n${formatCopySections([
    { title: "版型建议", content: fitAdvice.fit },
    { title: "长度建议", content: fitAdvice.length },
    { title: "颜色建议", content: fitAdvice.color },
    { title: "避雷提醒", content: fitAdvice.avoidTips },
  ])}`;
}
