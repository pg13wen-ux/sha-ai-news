export type AiMode = "mock" | "ai" | "fallback_mock";

export function aiStatusLabel(mode: AiMode, provider?: string) {
  if (mode === "ai") {
    if (provider === "deepseek") {
      return "由 DeepSeek 生成";
    }
    if (provider === "openai") {
      return "由 OpenAI 生成";
    }
    return "由 AI 生成";
  }

  if (mode === "fallback_mock") {
    return "当前为备用生成结果";
  }

  return "当前为示例结果";
}

export function friendlyAiError(error: unknown, action: string) {
  const response = (error as { response?: { status?: number; data?: { detail?: string } } }).response;
  const status = response?.status;
  const detail = response?.data?.detail;
  const hasRequest = Boolean((error as { request?: unknown }).request);

  if (status === 401) {
    return "登录已过期，请重新登录。";
  }

  if (status === 403) {
    return detail || "AI额度已用完，请升级套餐或联系管理员。";
  }

  if (status === 409 && detail) {
    return detail;
  }

  if (status === 429) {
    return detail || "请求太频繁了，请稍等一分钟后再试。";
  }

  if (status === 422) {
    return "输入信息不完整或格式不正确，请检查必填项后重试。";
  }

  if (status && status >= 500) {
    return `后端服务暂时不可用，${action}失败，请稍后重试。`;
  }

  if (hasRequest) {
    return "无法连接后端服务，请确认 API 已启动后重试。";
  }

  return `${action}失败，请稍后重试。`;
}

export function safeText(value: string | null | undefined, fallback = "暂无内容") {
  return typeof value === "string" && value.trim() ? value : fallback;
}

export function safeList(value: string[] | null | undefined, fallback = "暂无内容") {
  const items = (value ?? []).filter((item) => typeof item === "string" && item.trim());

  return items.length ? items : [fallback];
}
