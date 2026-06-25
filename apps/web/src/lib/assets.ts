import { apiClient } from "@/lib/api-client";

export type AssetType =
  | "content"
  | "rewrite"
  | "viral_analysis"
  | "outfit"
  | "prompt"
  | "product_research"
  | "batch_result"
  | "manual";

export type AssetRecord = {
  id: string;
  title: string;
  assetType: AssetType;
  category: string;
  tags: string[];
  source: string;
  contentPayload: Record<string, unknown>;
  summary: string;
  createdAt: string;
  updatedAt: string;
};

export type CreateAssetPayload = {
  title: string;
  assetType: AssetType;
  category?: string;
  tags?: string[];
  source?: string;
  contentPayload: Record<string, unknown>;
  summary?: string;
};

export async function createAsset(payload: CreateAssetPayload) {
  const response = await apiClient.post<AssetRecord>("/api/assets", {
    category: "未分类",
    tags: [],
    source: "手动保存",
    summary: summarizeAssetPayload(payload.contentPayload),
    ...payload,
  });
  return response.data;
}

export function summarizeAssetPayload(payload: Record<string, unknown>) {
  const candidates = [
    payload.summary,
    payload.title,
    payload.coverTitle,
    payload.hook,
    payload.cta,
    payload.productName,
  ];
  const match = candidates.find((value) => typeof value === "string" && value.trim());
  if (match) {
    return String(match).slice(0, 200);
  }
  return JSON.stringify(payload).slice(0, 200);
}

export function formatAssetContent(payload: Record<string, unknown>) {
  return JSON.stringify(payload, null, 2);
}
