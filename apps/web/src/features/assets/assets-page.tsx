"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Archive, ClipboardCopy, Search, Send, Trash2, X } from "lucide-react";

import { friendlyAiError } from "@/lib/ai-ui";
import { apiClient } from "@/lib/api-client";
import type { AssetRecord, AssetType } from "@/lib/assets";
import { copyToClipboard } from "@/lib/clipboard";

const assetTypeOptions: { value: AssetType | ""; label: string }[] = [
  { value: "", label: "全部" },
  { value: "content", label: "内容工厂" },
  { value: "rewrite", label: "AI仿写" },
  { value: "viral_analysis", label: "爆款拆解" },
  { value: "outfit", label: "搭配助手" },
  { value: "prompt", label: "AI提示词" },
  { value: "product_research", label: "选品中心" },
  { value: "batch_result", label: "批量任务" },
  { value: "manual", label: "手动素材" },
];

export function AssetsPage() {
  const [assets, setAssets] = useState<AssetRecord[]>([]);
  const [keyword, setKeyword] = useState("");
  const [type, setType] = useState<AssetType | "">("");
  const [selectedAsset, setSelectedAsset] = useState<AssetRecord | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const counts = useMemo(() => {
    const total = assets.length;
    const aiSaved = assets.filter((asset) => asset.assetType !== "manual").length;
    const categories = new Set(assets.map((asset) => asset.category).filter(Boolean)).size;
    return { total, aiSaved, categories };
  }, [assets]);

  const loadAssets = useCallback(async () => {
    setIsLoading(true);
    setError("");

    try {
      const response = await apiClient.get<{ assets: AssetRecord[] }>("/api/assets", {
        params: { type: type || undefined, keyword: keyword || undefined, limit: 50 },
      });
      setAssets(response.data.assets);
    } catch (loadError) {
      setError(friendlyAiError(loadError, "加载素材库"));
    } finally {
      setIsLoading(false);
    }
  }, [keyword, type]);

  useEffect(() => {
    void loadAssets();
  }, [loadAssets]);

  async function deleteAsset(assetId: string) {
    setMessage("");
    setError("");
    try {
      await apiClient.delete(`/api/assets/${assetId}`);
      setAssets((current) => current.filter((asset) => asset.id !== assetId));
      setSelectedAsset((current) => (current?.id === assetId ? null : current));
      setMessage("素材已删除。");
    } catch (deleteError) {
      setError(friendlyAiError(deleteError, "删除素材"));
    }
  }

  async function copyAsset(asset: AssetRecord) {
    const copied = await copyToClipboard(formatReadableAssetText(asset));
    setMessage(copied ? "已复制" : "复制失败，请手动复制。");
  }

  return (
    <section className="space-y-6">
      <div className="section-card lg:p-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-sm font-medium text-muted-foreground">抖货AI 内容资产中心</p>
            <h1 className="mt-2 text-2xl font-semibold tracking-normal text-foreground sm:text-3xl">素材库</h1>
            <p className="mt-3 text-sm leading-6 text-muted-foreground sm:text-base">
              保存和管理当前账号的 AI 生成结果，方便复制复用和继续生产。
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Link className="secondary-button h-10 px-4" href="/content-factory">
              去内容工厂
            </Link>
            <Link className="primary-button px-4" href="/prompt-engine">
              去AI提示词
            </Link>
          </div>
        </div>
      </div>

      {error ? <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm leading-6 text-red-700">{error}</div> : null}
      {message ? <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm leading-6 text-emerald-800">{message}</div> : null}

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="素材总数" value={`${counts.total}`} />
        <StatCard label="AI 保存" value={`${counts.aiSaved}`} />
        <StatCard label="覆盖类目" value={`${counts.categories}`} />
      </div>

      <section className="section-card p-5">
        <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_13rem_auto]">
          <label className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              className="input pl-9"
              onChange={(event) => setKeyword(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  void loadAssets();
                }
              }}
              placeholder="搜索标题、类目、来源、摘要"
              value={keyword}
            />
          </label>
          <select className="input" onChange={(event) => setType(event.target.value as AssetType | "")} value={type}>
            {assetTypeOptions.map((option) => (
              <option key={option.value || "all"} value={option.value}>{option.label}</option>
            ))}
          </select>
          <button
            className="primary-button px-4"
            onClick={loadAssets}
            type="button"
          >
            搜索
          </button>
        </div>
      </section>

      {isLoading ? <LoadingGrid /> : assets.length ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {assets.map((asset) => (
            <AssetCard
              asset={asset}
              key={asset.id}
              onCopy={() => copyAsset(asset)}
              onDelete={() => deleteAsset(asset.id)}
              onOpen={() => setSelectedAsset(asset)}
            />
          ))}
        </div>
      ) : (
        <div className="rounded-lg border bg-white p-10 text-center shadow-sm">
          <Archive className="mx-auto h-8 w-8 text-muted-foreground" />
          <h3 className="mt-4 text-lg font-semibold text-foreground">暂无素材</h3>
          <p className="mt-2 text-sm text-muted-foreground">去内容工厂或AI提示词保存素材，之后会显示在这里。</p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Link className="primary-button px-4" href="/content-factory">去内容工厂</Link>
            <Link className="secondary-button px-4" href="/prompt-engine">去AI提示词</Link>
          </div>
        </div>
      )}

      {selectedAsset ? (
        <AssetDetailDialog
          asset={selectedAsset}
          onClose={() => setSelectedAsset(null)}
          onCopy={() => copyAsset(selectedAsset)}
          onDelete={() => deleteAsset(selectedAsset.id)}
        />
      ) : null}
    </section>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <article className="section-card p-5">
      <p className="text-sm font-medium text-muted-foreground">{label}</p>
      <p className="mt-3 text-3xl font-semibold tracking-normal text-foreground">{value}</p>
    </article>
  );
}

function AssetCard({
  asset,
  onOpen,
  onCopy,
  onDelete,
}: {
  asset: AssetRecord;
  onOpen: () => void;
  onCopy: () => void;
  onDelete: () => void;
}) {
  return (
    <article className="section-card p-5 transition-colors hover:border-slate-300">
      <button className="block w-full text-left" onClick={onOpen} type="button">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="rounded-md bg-muted px-2 py-1 text-xs font-medium text-muted-foreground">{assetTypeLabel(asset.assetType)}</span>
            <h3 className="mt-3 text-base font-semibold leading-6 text-foreground">{asset.title}</h3>
          </div>
          <span className="text-xs text-muted-foreground">{formatDate(asset.createdAt)}</span>
        </div>
        <p className="mt-3 line-clamp-3 text-sm leading-6 text-muted-foreground">{friendlyAssetSummary(asset)}</p>
      </button>
      <div className="mt-4 flex flex-wrap gap-2">
        <Badge>{asset.category}</Badge>
        <Badge>{asset.source}</Badge>
        {asset.tags.map((tag) => <Badge key={tag}>{tag}</Badge>)}
      </div>
      <div className="mt-5 grid grid-cols-2 gap-2">
        <button className="action-button" onClick={onOpen} type="button">查看详情</button>
        <button className="action-button" onClick={onCopy} type="button">复制</button>
      </div>
      <button
        className="danger-button mt-2 h-9 min-h-9 w-full px-3"
        onClick={onDelete}
        type="button"
      >
        <Trash2 className="h-4 w-4" />
        删除
      </button>
    </article>
  );
}

function AssetDetailDialog({
  asset,
  onClose,
  onCopy,
  onDelete,
}: {
  asset: AssetRecord;
  onClose: () => void;
  onCopy: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 px-4 py-6 sm:items-center">
      <div className="w-full max-w-3xl rounded-lg border bg-white shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b p-5">
          <div>
            <p className="text-sm font-medium text-muted-foreground">{assetTypeLabel(asset.assetType)} · {asset.category}</p>
            <h2 className="mt-1 text-xl font-semibold text-foreground">{asset.title}</h2>
          </div>
          <button
            aria-label="关闭素材详情"
            className="flex h-9 w-9 items-center justify-center rounded-md border text-muted-foreground hover:bg-muted hover:text-foreground"
            onClick={onClose}
            type="button"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="max-h-[75vh] space-y-5 overflow-y-auto p-5">
          <DetailBlock title="摘要" content={friendlyAssetSummary(asset)} />
          <ReadableAssetDetail asset={asset} />
          <details className="rounded-lg border bg-background p-4 text-sm leading-6 text-foreground">
            <summary className="cursor-pointer font-semibold">查看原始数据</summary>
            <pre className="mt-3 whitespace-pre-wrap break-words font-mono text-xs text-muted-foreground">
              {formatRawAssetContent(asset.contentPayload)}
            </pre>
          </details>
          <div className="flex flex-wrap gap-2">
            <Badge>{asset.source}</Badge>
            {asset.tags.map((tag) => <Badge key={tag}>{tag}</Badge>)}
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <Link className="action-button" href="/content-factory">
              <Send className="h-4 w-4" />
              用于内容生成
            </Link>
            <button className="action-button" onClick={onCopy} type="button">
              <ClipboardCopy className="h-4 w-4" />
              复制
            </button>
            <button className="danger-button" onClick={onDelete} type="button">
              <Trash2 className="h-4 w-4" />
              删除
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function DetailBlock({ title, content }: { title: string; content: string }) {
  return (
    <div className="rounded-lg border bg-background p-4 text-sm leading-6 text-foreground">
      <p className="font-semibold">{title}</p>
      <pre className="mt-2 whitespace-pre-wrap break-words font-sans">{content}</pre>
    </div>
  );
}

type ReadableSection = {
  title: string;
  content: string | string[];
};

function ReadableAssetDetail({ asset }: { asset: AssetRecord }) {
  const sections = assetSections(asset);

  return (
    <div className="space-y-4">
      {sections.map((section) => (
        <ReadableSectionBlock key={section.title} section={section} />
      ))}
    </div>
  );
}

function ReadableSectionBlock({ section }: { section: ReadableSection }) {
  const items = Array.isArray(section.content) ? section.content.filter(Boolean) : [];

  return (
    <div className="rounded-lg border bg-background p-4 text-sm leading-6 text-foreground">
      <p className="font-semibold">{section.title}</p>
      {items.length ? (
        <ul className="mt-2 list-disc space-y-1 pl-5">
          {items.map((item, index) => (
            <li className="break-words" key={`${section.title}-${index}`}>{item}</li>
          ))}
        </ul>
      ) : (
        <pre className="mt-2 whitespace-pre-wrap break-words font-sans">{String(section.content || "暂无内容")}</pre>
      )}
    </div>
  );
}

function assetSections(asset: AssetRecord): ReadableSection[] {
  const payload = recordValue(asset.contentPayload);

  switch (asset.assetType) {
    case "content": {
      const item = firstRecord(payload.generatedItems);
      return compactSections([
        section("标题", textValue(item.title ?? item.coverTitle ?? asset.title)),
        section("图文分页/视频脚本", textList(item.pages ?? item.shots ?? item.voiceover ?? item.subtitles)),
        section("CTA", textValue(item.cta)),
        section("合规提醒", textList(item.complianceTips)),
      ]);
    }
    case "rewrite": {
      const item = recordValue(payload.generatedItem) || firstRecord(payload.generatedItems);
      return compactSections([
        section("标题", textValue(item.title ?? item.coverTitle ?? asset.title)),
        section("改写结果", textList(item.pages ?? item.shots ?? item.voiceover ?? item.subtitles)),
        section("CTA", textValue(item.cta)),
        section("差异点", textList(item.differences)),
        section("合规提醒", textList(item.complianceTips)),
      ]);
    }
    case "viral_analysis": {
      const analysis = recordValue(payload.analysis);
      return compactSections([
        section("爆款评分", textValue(analysis.score ?? analysis.conversionPotential)),
        section("Hook拆解", textList(analysis.mainHooks ?? analysis.hookAnalysis)),
        section("结构拆解", textList(analysis.timeline ?? analysis.pageStructure ?? analysis.reusableDirection)),
        section("可复用模板", textList(analysis.reusableTemplates)),
        section("风险提示", textList(analysis.complianceTips ?? analysis.riskTips)),
      ]);
    }
    case "outfit": {
      const outfit = firstRecord(payload.outfits);
      return compactSections([
        section("搭配标题", textValue(outfit.title ?? asset.title)),
        section("单品组合", textList(outfit.recommendedItems ?? outfit.coreItem)),
        section("适合人群", textValue(outfit.targetPeople)),
        section("穿搭理由", textValue(outfit.outfitReason)),
        section("带货卖点", textList(outfit.sellingPoints)),
        section("合规提醒", textList(outfit.complianceTips)),
      ]);
    }
    case "prompt": {
      const prompt = firstRecord(payload.prompts);
      return compactSections([
        section("AI作图提示词", textValue(prompt.imagePrompt)),
        section("负面提示词", textValue(prompt.negativePrompt)),
        section("风格关键词", textList(prompt.styleKeywords)),
        section("构图建议", textValue(prompt.composition)),
        section("分页结构", textList(prompt.pageStructure)),
        section("合规提醒", textList(prompt.complianceTips)),
      ]);
    }
    case "product_research": {
      const recommendResult = recordValue(payload.recommendResult);
      const analysisResult = recordValue(payload.analysisResult);
      const recommendations = textList(recommendResult.recommendations ?? analysisResult.analysis);
      return compactSections([
        section("商品建议", recommendations.length ? recommendations : textValue(payload.productName ?? asset.title)),
        section("推荐理由", textList(recommendResult.reason ?? analysisResult.coreSellingPoints ?? analysisResult.sellingPoints)),
        section("目标客群", textList(recommendResult.targetAudience ?? analysisResult.targetPeople ?? payload.targetAudience)),
        section("风险提示", textList(recommendResult.riskTips ?? analysisResult.riskTips ?? analysisResult.complianceTips)),
      ]);
    }
    case "batch_result": {
      const items = arrayValue(payload.items);
      return compactSections([
        section("批量任务摘要", [
          `总数：${textValue(payload.requestedCount, "0")}`,
          `成功：${textValue(payload.successCount, "0")}`,
          `失败：${textValue(payload.failedCount, "0")}`,
        ]),
        section("每条结果摘要", items.map((item, index) => formatBatchItem(item, index))),
      ]);
    }
    case "manual":
    default:
      return compactSections([
        section("标题", textValue(payload.title ?? asset.title)),
        section("内容", textValue(payload.summary ?? asset.summary ?? formatRawAssetContent(payload))),
      ]);
  }
}

function formatReadableAssetText(asset: AssetRecord) {
  const header = [
    asset.title,
    `类型：${assetTypeLabel(asset.assetType)}`,
    `来源：${asset.source || "未知"}`,
    `创建时间：${formatDate(asset.createdAt)}`,
  ];
  const body = assetSections(asset).map((sectionItem) => {
    const content = Array.isArray(sectionItem.content) ? sectionItem.content.join("\n") : sectionItem.content;
    return `${sectionItem.title}\n${content || "暂无内容"}`;
  });

  return [...header, "", ...body].join("\n\n");
}

function friendlyAssetSummary(asset: AssetRecord) {
  if (asset.summary?.trim()) {
    return asset.summary.trim();
  }

  const firstSection = assetSections(asset)[0];
  const content = Array.isArray(firstSection?.content) ? firstSection.content.join(" ") : firstSection?.content;
  return truncateText(content || "暂无摘要", 120);
}

function section(title: string, content: string | string[]): ReadableSection {
  return { title, content };
}

function compactSections(sections: ReadableSection[]) {
  return sections.filter((sectionItem) => {
    if (Array.isArray(sectionItem.content)) {
      return sectionItem.content.some((item) => item.trim());
    }
    return sectionItem.content.trim();
  });
}

function recordValue(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function arrayValue(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function firstRecord(value: unknown): Record<string, unknown> {
  return recordValue(arrayValue(value)[0]);
}

function textValue(value: unknown, fallback = "暂无内容"): string {
  if (typeof value === "string") {
    return value.trim() || fallback;
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  if (Array.isArray(value)) {
    return textList(value).join("\n") || fallback;
  }
  if (value && typeof value === "object") {
    return formatObjectLine(value as Record<string, unknown>) || fallback;
  }
  return fallback;
}

function textList(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((item) => textValue(item, "")).filter(Boolean);
  }
  const text = textValue(value, "");
  return text ? [text] : [];
}

function formatObjectLine(value: Record<string, unknown>) {
  return Object.entries(value)
    .map(([key, entry]) => {
      const text = textValue(entry, "");
      return text ? `${key}：${text}` : "";
    })
    .filter(Boolean)
    .join("；");
}

function formatBatchItem(value: unknown, index: number) {
  const item = recordValue(value);
  const output = recordValue(item.outputPayload);
  const summary = textValue(item.outputSummary ?? output.summary ?? output.title ?? output.content ?? item.errorMessage, "");
  return `#${textValue(item.itemIndex, String(index + 1))} ${textValue(item.status, "unknown")}：${summary || "暂无摘要"}`;
}

function formatRawAssetContent(payload: Record<string, unknown>) {
  return JSON.stringify(payload, null, 2);
}

function truncateText(value: string, maxLength: number) {
  return value.length > maxLength ? `${value.slice(0, maxLength)}...` : value;
}

function Badge({ children }: { children: React.ReactNode }) {
  return <span className="rounded-md border px-2 py-1 text-xs font-medium text-muted-foreground">{children}</span>;
}

function LoadingGrid() {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: 6 }, (_, index) => <div className="h-56 animate-pulse rounded-lg border bg-muted" key={index} />)}
    </div>
  );
}

function assetTypeLabel(value: AssetType) {
  return assetTypeOptions.find((option) => option.value === value)?.label ?? value;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}
