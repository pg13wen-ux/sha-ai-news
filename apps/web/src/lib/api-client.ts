import axios from "axios";

export const AUTH_EXPIRED_EVENT = "douhuo_auth_expired";

export const apiClient = axios.create({
  baseURL: "",
  timeout: 30000,
});

apiClient.interceptors.request.use((config) => {
  if (typeof window === "undefined") {
    return config;
  }

  const token = window.localStorage.getItem("douhuo_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

apiClient.interceptors.response.use(
  (response) => {
    trackSuccessfulApiAction(response.config.url ?? "", response.config.method ?? "", response.data);
    return response;
  },
  (error) => {
    if (typeof window !== "undefined" && error?.response?.status === 401) {
      window.localStorage.removeItem("douhuo_token");
      window.dispatchEvent(new CustomEvent(AUTH_EXPIRED_EVENT));
    }

    return Promise.reject(error);
  },
);

function trackSuccessfulApiAction(url: string, method: string, data: unknown) {
  if (typeof window === "undefined" || method.toLowerCase() !== "post" || url.includes("/api/analytics/")) {
    return;
  }

  const eventName = eventNameForRequest(url, data);
  if (!eventName) {
    return;
  }

  void apiClient.post("/api/analytics/event", {
    eventName,
    page: window.location.pathname,
    metadata: metadataForRequest(url, data),
  });
}

function eventNameForRequest(url: string, data: unknown) {
  if (url.includes("/api/content/generate")) return "content_generate";
  if (url.includes("/api/rewrite/generate")) return "rewrite_generate";
  if (url.includes("/api/viral-analysis/analyze")) return "viral_analysis_generate";
  if (url.includes("/api/outfit/generate")) return "outfit_generate";
  if (url.includes("/api/prompts/generate")) return "prompt_generate";
  if (url.includes("/api/product-research/")) return "product_research_generate";
  if (url.includes("/api/ai-hub/plan")) return "ai_hub_generate";
  if (url.endsWith("/api/assets") || url === "/api/assets") return "asset_save";
  if (url.endsWith("/api/batch-tasks") || url === "/api/batch-tasks") return "batch_task_create";
  if (url.includes("/api/orders/create")) return "order_create";
  if (url.includes("/api/orders/confirm") && responseOrderStatus(data) === "paid") return "order_paid";
  return "";
}

function metadataForRequest(url: string, data: unknown) {
  const body = data && typeof data === "object" ? (data as Record<string, unknown>) : {};
  return {
    endpoint: url,
    mode: typeof body.mode === "string" ? body.mode : undefined,
    provider: typeof body.provider === "string" ? body.provider : undefined,
    orderStatus: responseOrderStatus(data),
  };
}

function responseOrderStatus(data: unknown) {
  if (!data || typeof data !== "object") {
    return "";
  }
  const order = (data as { order?: { status?: unknown } }).order;
  return typeof order?.status === "string" ? order.status : "";
}
