import { config as loadEnv } from "dotenv";
import { generateArticleDraft } from "@/lib/ai/provider";

loadEnv({ path: ".env" });
loadEnv({ path: ".env.local", override: true });

const mode = process.argv[2] || "current";
const originalKey = process.env.GEMINI_API_KEY;

if (mode === "no-key") {
  delete process.env.GEMINI_API_KEY;
}

if (mode === "bad-key") {
  process.env.GEMINI_API_KEY = "bad-key-for-stage-6";
}

const input = {
  title: "Amazon launches new AI tools for sellers and ad operations",
  content:
    "Amazon announced new AI tools that help sellers create product content, optimize ads, and improve store operations. The update may help ecommerce teams reduce manual work, test more product copy, and respond faster to platform changes.",
  sourceName: "Stage 6 Provider Check",
  sourceCategoryHint: "AI电商",
  originalUrl: "https://example.com/stage6-provider-check"
};

async function main() {
  const result = await generateArticleDraft(input);

  console.log(
    JSON.stringify(
      {
        mode,
        hadOriginalKey: Boolean(originalKey),
        provider: result.provider,
        fallbackReason: result.fallbackReason,
        draft: {
          title: result.draft.title,
          summary: result.draft.summary,
          categoryName: result.draft.categoryName,
          tags: result.draft.tags.map((tag) => tag.name),
          isImportant: result.draft.isImportant,
          importanceReason: result.draft.importanceReason,
          commercialValue: result.draft.commercialValue,
          confidence: result.draft.confidence,
          aiStatus: result.draft.aiStatus
        }
      },
      null,
      2
    )
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
