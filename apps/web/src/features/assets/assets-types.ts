export type AssetType = "商品素材" | "图文文案" | "视频脚本" | "搭配方案" | "爆款结构";
export type AssetTab = "全部" | AssetType;
export type AssetIndustry = "全部" | "女装" | "男装" | "美妆" | "家居" | "数码";
export type AssetSource = "全部" | "内容工厂" | "爆款拆解" | "AI仿写" | "搭配助手" | "手动上传";
export type AssetSort = "最新" | "最早" | "使用次数最多";

export type AssetItem = {
  id: string;
  title: string;
  type: AssetType;
  industry: Exclude<AssetIndustry, "全部">;
  source: Exclude<AssetSource, "全部">;
  tags: string[];
  updatedAt: string;
  usageCount: number;
  summary: string;
  fullContent: string;
  bestUse: string;
  reuseAdvice: string;
};

export type AssetFilters = {
  tab: AssetTab;
  keyword: string;
  industry: AssetIndustry;
  source: AssetSource;
};
