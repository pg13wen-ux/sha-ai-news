import * as cheerio from "cheerio";
import { normalizeWhitespace, stripHtml } from "@/lib/crawler/text";

const userAgent =
  "Mozilla/5.0 (compatible; ShaAiNewsBot/0.1; +https://example.com/bot)";

export async function fetchWithTimeout(url: string, timeoutMs = 15000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(url, {
      headers: {
        "user-agent": userAgent,
        accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"
      },
      signal: controller.signal
    });
  } finally {
    clearTimeout(timeout);
  }
}

export async function extractArticleText(url: string) {
  const response = await fetchWithTimeout(url);

  if (!response.ok) {
    throw new Error(`Article request failed: ${response.status}`);
  }

  const contentType = response.headers.get("content-type") || "";
  const raw = await response.text();

  if (!contentType.includes("html") && !raw.includes("<html")) {
    return normalizeWhitespace(stripHtml(raw));
  }

  const $ = cheerio.load(raw);
  $("script, style, noscript, svg, iframe, nav, header, footer, aside, form").remove();

  const candidates = [
    "article",
    "main",
    "[role='main']",
    ".article-content",
    ".post-content",
    ".entry-content",
    ".content",
    "body"
  ];

  for (const selector of candidates) {
    const text = normalizeWhitespace($(selector).first().text());
    if (text.length > 300) {
      return text;
    }
  }

  return normalizeWhitespace($("body").text());
}
