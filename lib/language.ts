export type ContentLanguage = "zh" | "en" | "unknown";

export function detectContentLanguage(text: string): ContentLanguage {
  const normalized = text.replace(/\s+/g, " ").trim();

  if (!normalized) {
    return "unknown";
  }

  const cjkCount = normalized.match(/[\u3400-\u9fff]/g)?.length || 0;
  const latinWords = normalized.match(/[A-Za-z][A-Za-z'-]*/g)?.length || 0;
  const totalSignal = cjkCount + latinWords;

  if (totalSignal < 20) {
    return "unknown";
  }

  const cjkRatio = cjkCount / totalSignal;

  if (cjkCount >= 80 || cjkRatio >= 0.35) {
    return "zh";
  }

  if (latinWords >= 80 && cjkRatio < 0.12) {
    return "en";
  }

  return "unknown";
}

export function isPublishableWithoutAi(text: string) {
  return detectContentLanguage(text) === "zh";
}
