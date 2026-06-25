export type AiHistoryRecord<TInput = Record<string, unknown>, TOutput = Record<string, unknown>> = {
  id: string;
  created_at: string;
  provider: string;
  model: string;
  mode: "mock" | "ai" | "fallback_mock";
  user_id?: string;
  input_payload: TInput;
  output_payload: TOutput;
};

export type AiHistoryResponse<TInput = Record<string, unknown>, TOutput = Record<string, unknown>> = {
  records: AiHistoryRecord<TInput, TOutput>[];
};

export function formatHistoryTime(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "刚刚";
  }

  return date.toLocaleString("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}
