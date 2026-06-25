export type ProductCategory = "全部" | "女装" | "男装" | "美妆" | "家居" | "数码";
export type ContentFormat = "全部" | "图文" | "短视频";
export type PriceRange = "全部" | "0-50" | "50-100" | "100-200" | "200+";
export type CommissionFilter = "全部" | "10%+" | "20%+" | "30%+";
export type StyleTag = "全部" | "小个子" | "Clean Fit" | "通勤" | "辣妹" | "极简" | "家居收纳";
export type ProductSort = "heat" | "commission" | "price-asc";

export type ProductFilters = {
  category: ProductCategory;
  contentFormat: ContentFormat;
  priceRange: PriceRange;
  commission: CommissionFilter;
  styleTag: StyleTag;
};

export type Product = {
  id: string;
  name: string;
  category: Exclude<ProductCategory, "全部">;
  price: number;
  commissionRate: number;
  heatScore: number;
  trendTag: string;
  contentFormats: Exclude<ContentFormat, "全部">[];
  reason: string;
  styleTags: Exclude<StyleTag, "全部">[];
  creatorType: string;
  sellingPoints: string[];
  angles: string[];
  riskNote: string;
};
