import { apiClient } from "@/lib/api-client";

export type AnalyticsEventName =
  | "page_view"
  | "content_generate"
  | "rewrite_generate"
  | "viral_analysis_generate"
  | "outfit_generate"
  | "prompt_generate"
  | "product_research_generate"
  | "ai_hub_generate"
  | "asset_save"
  | "batch_task_create"
  | "order_create"
  | "order_paid"
  | "login"
  | "register";

export async function trackAnalyticsEvent(
  eventName: AnalyticsEventName,
  metadata: Record<string, unknown> = {},
  page = typeof window !== "undefined" ? window.location.pathname : "",
) {
  try {
    await apiClient.post("/api/analytics/event", { eventName, page, metadata });
  } catch {
    // Analytics should never block the user's workflow.
  }
}
