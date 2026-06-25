export type CopySection = {
  title: string;
  content?: string | number | string[] | null;
};

export async function copyToClipboard(value: string): Promise<boolean> {
  const text = value.trim();
  if (!text) {
    return false;
  }

  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to the textarea fallback below.
    }
  }

  if (typeof document === "undefined") {
    return false;
  }

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.left = "-9999px";
  textarea.style.top = "0";
  document.body.appendChild(textarea);
  textarea.focus();
  textarea.select();

  try {
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    document.body.removeChild(textarea);
  }
}

export function formatCopySections(sections: CopySection[]): string {
  return sections
    .map((section) => {
      const content = formatCopyValue(section.content);
      return content ? `${section.title}\n${content}` : "";
    })
    .filter(Boolean)
    .join("\n\n");
}

function formatCopyValue(value: CopySection["content"]): string {
  if (Array.isArray(value)) {
    return value.filter(Boolean).join("\n");
  }
  if (value === null || value === undefined) {
    return "";
  }
  return String(value);
}
