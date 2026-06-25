export function filterAssets(assets, filters) {
  const keyword = filters.keyword.trim().toLowerCase();

  return assets.filter((asset) => {
    if (filters.tab !== "全部" && asset.type !== filters.tab) {
      return false;
    }

    if (filters.industry !== "全部" && asset.industry !== filters.industry) {
      return false;
    }

    if (filters.source !== "全部" && asset.source !== filters.source) {
      return false;
    }

    if (!keyword) {
      return true;
    }

    const haystack = [asset.title, asset.type, asset.industry, asset.source, asset.summary, ...asset.tags]
      .join(" ")
      .toLowerCase();

    return haystack.includes(keyword);
  });
}

export function sortAssets(assets, sortBy) {
  return [...assets].sort((a, b) => {
    if (sortBy === "最早") {
      return new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime();
    }

    if (sortBy === "使用次数最多") {
      return b.usageCount - a.usageCount;
    }

    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
  });
}
