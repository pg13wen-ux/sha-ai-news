import { geminiProvider } from "@/lib/ai/gemini";
import { ruleBasedProvider } from "@/lib/ai/rule-based";
import type { ArticleDraft, ArticleDraftInput } from "@/lib/ai/types";

export type GenerateDraftResult = {
  draft: ArticleDraft;
  provider: "gemini" | "rule-based";
  fallbackReason: string | null;
};

export async function generateArticleDraft(
  input: ArticleDraftInput
): Promise<GenerateDraftResult> {
  if (!process.env.GEMINI_API_KEY) {
    return {
      draft: await ruleBasedProvider.generateArticleDraft(input),
      provider: "rule-based",
      fallbackReason: "Missing GEMINI_API_KEY"
    };
  }

  try {
    return {
      draft: await geminiProvider.generateArticleDraft(input),
      provider: "gemini",
      fallbackReason: null
    };
  } catch (error) {
    return {
      draft: await ruleBasedProvider.generateArticleDraft(input),
      provider: "rule-based",
      fallbackReason: error instanceof Error ? error.message : "Gemini provider failed"
    };
  }
}
