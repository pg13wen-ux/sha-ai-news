export function parseTagNames(input: string) {
  return Array.from(
    new Set(
      input
        .split(/[,，\n]/)
        .map((tag) => tag.trim())
        .filter(Boolean)
    )
  ).slice(0, 20);
}

export function tagSlug(name: string) {
  const isAsciiOnly = /^[\x00-\x7F]+$/.test(name);
  const asciiSlug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  if (isAsciiOnly && asciiSlug) {
    return asciiSlug.slice(0, 80);
  }

  let hash = 0;
  for (let index = 0; index < name.length; index += 1) {
    hash = (hash * 31 + name.charCodeAt(index)) >>> 0;
  }

  return `tag-${hash.toString(36)}`;
}
