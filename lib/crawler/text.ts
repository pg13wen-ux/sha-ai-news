import * as cheerio from "cheerio";

export function stripHtml(input: string) {
  const $ = cheerio.load(input);
  $("script, style, noscript, svg, iframe").remove();
  return $.text().replace(/\s+/g, " ").trim();
}

export function normalizeWhitespace(input: string) {
  return input.replace(/\r/g, "\n").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
}

export function readableLength(input: string) {
  const cjkChars = input.match(/[\u3400-\u9fff]/g)?.length || 0;
  const asciiWords = input.match(/[A-Za-z0-9]+/g)?.length || 0;
  return cjkChars + asciiWords * 2;
}

export function isContentTooShort(input: string, threshold = 500) {
  return readableLength(input) < threshold;
}

export function makeExcerpt(input: string, maxLength = 220) {
  const text = normalizeWhitespace(stripHtml(input));
  if (text.length <= maxLength) {
    return text;
  }

  return `${text.slice(0, maxLength).replace(/[，。,.!?！？；;：:、\s]+$/g, "")}...`;
}

export function titleFingerprint(title: string) {
  return title
    .toLowerCase()
    .replace(/https?:\/\/\S+/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, "")
    .trim();
}

export function shortHash(input: string) {
  let hash = 2166136261;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }

  return (hash >>> 0).toString(36);
}
