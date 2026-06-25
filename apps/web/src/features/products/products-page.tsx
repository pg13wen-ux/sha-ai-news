"use client";

import { useMemo, useState } from "react";
import {
  Bookmark,
  ChevronDown,
  Download,
  FileText,
  SlidersHorizontal,
  Sparkles,
  Video,
  X,
} from "lucide-react";

import { cn } from "@/lib/utils";

import rawProducts from "./products-data.json";
import { filterProducts, sortProducts } from "./products-filter.mjs";
import type {
  CommissionFilter,
  ContentFormat,
  PriceRange,
  Product,
  ProductCategory,
  ProductFilters,
  ProductSort,
  StyleTag,
} from "./products-types";

const products = rawProducts as Product[];

const categories: ProductCategory[] = ["全部", "女装", "男装", "美妆", "家居", "数码"];
const formats: ContentFormat[] = ["全部", "图文", "短视频"];
const priceRanges: PriceRange[] = ["全部", "0-50", "50-100", "100-200", "200+"];
const commissions: CommissionFilter[] = ["全部", "10%+", "20%+", "30%+"];
const styleTags: StyleTag[] = ["全部", "小个子", "Clean Fit", "通勤", "辣妹", "极简", "家居收纳"];

const sortLabels: Record<ProductSort, string> = {
  heat: "热度最高",
  commission: "佣金最高",
  "price-asc": "价格从低到高",
};

const initialFilters: ProductFilters = {
  category: "全部",
  contentFormat: "全部",
  priceRange: "全部",
  commission: "全部",
  styleTag: "全部",
};

export function ProductsPage() {
  const [filters, setFilters] = useState<ProductFilters>(initialFilters);
  const [sortBy, setSortBy] = useState<ProductSort>("heat");
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  const visibleProducts = useMemo(() => {
    return sortProducts(filterProducts(products, filters), sortBy);
  }, [filters, sortBy]);

  return (
    <section className="space-y-6">
      <div className="rounded-lg border bg-white p-6 shadow-sm lg:p-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-sm font-medium text-muted-foreground">抖货AI 选品工作台</p>
            <h1 className="mt-2 text-2xl font-semibold tracking-normal text-foreground sm:text-3xl">
              选品中心
            </h1>
            <p className="mt-3 text-sm leading-6 text-muted-foreground sm:text-base">
              发现适合图文和短视频带货的高潜力商品
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <button className="secondary-button px-4">
              <Download className="h-4 w-4" />
              导入商品
            </button>
            <button className="primary-button px-4">
              <Sparkles className="h-4 w-4" />
              批量生成内容
            </button>
          </div>
        </div>
      </div>

      <div className="rounded-lg border bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
          <div className="space-y-4">
            <FilterGroup
              label="行业"
              options={categories}
              value={filters.category}
              onChange={(value) => setFilters((current) => ({ ...current, category: value as ProductCategory }))}
            />
            <FilterGroup
              label="内容形式"
              options={formats}
              value={filters.contentFormat}
              onChange={(value) =>
                setFilters((current) => ({ ...current, contentFormat: value as ContentFormat }))
              }
            />
            <FilterGroup
              label="价格区间"
              options={priceRanges}
              value={filters.priceRange}
              onChange={(value) => setFilters((current) => ({ ...current, priceRange: value as PriceRange }))}
            />
            <FilterGroup
              label="佣金比例"
              options={commissions}
              value={filters.commission}
              onChange={(value) =>
                setFilters((current) => ({ ...current, commission: value as CommissionFilter }))
              }
            />
            <FilterGroup
              label="风格标签"
              options={styleTags}
              value={filters.styleTag}
              onChange={(value) => setFilters((current) => ({ ...current, styleTag: value as StyleTag }))}
            />
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <label className="text-sm font-medium text-muted-foreground" htmlFor="product-sort">
              排序
            </label>
            <div className="relative">
              <select
                id="product-sort"
                className="h-10 appearance-none rounded-md border bg-background pl-3 pr-9 text-sm outline-none focus:border-ring focus:ring-2 focus:ring-ring/10"
                value={sortBy}
                onChange={(event) => setSortBy(event.target.value as ProductSort)}
              >
                {Object.entries(sortLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-foreground">商品列表</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            当前显示 {visibleProducts.length} 个商品，重点覆盖男装、女装服饰选品。
          </p>
        </div>
        <div className="hidden items-center gap-2 rounded-md border bg-white px-3 py-2 text-sm text-muted-foreground sm:flex">
          <SlidersHorizontal className="h-4 w-4" />
          前端筛选
        </div>
      </div>

      {visibleProducts.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visibleProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              onOpen={() => setSelectedProduct(product)}
            />
          ))}
        </div>
      ) : (
        <div className="rounded-lg border bg-white p-10 text-center shadow-sm">
          <h3 className="text-lg font-semibold text-foreground">没有找到符合条件的商品</h3>
          <p className="mt-2 text-sm text-muted-foreground">试试放宽行业、价格或风格标签，重新发现高潜力选品。</p>
          <button
            className="primary-button mt-5 px-4"
            onClick={() => setFilters(initialFilters)}
          >
            重置筛选
          </button>
        </div>
      )}

      {selectedProduct ? (
        <ProductDetailDialog product={selectedProduct} onClose={() => setSelectedProduct(null)} />
      ) : null}
    </section>
  );
}

function FilterGroup({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: string[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="grid gap-2 lg:grid-cols-[5rem_1fr] lg:items-center">
      <span className="text-sm font-medium text-muted-foreground">{label}</span>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <button
            key={option}
            className={cn(
              "h-8 rounded-md border px-3 text-sm font-medium transition-colors",
              value === option
                ? "border-primary bg-primary text-primary-foreground"
                : "bg-white text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
            onClick={() => onChange(option)}
            type="button"
          >
            {option}
          </button>
        ))}
      </div>
    </div>
  );
}

function ProductCard({ product, onOpen }: { product: Product; onOpen: () => void }) {
  return (
    <article
      className="cursor-pointer rounded-lg border bg-white p-5 shadow-sm transition-colors hover:border-slate-300"
      onClick={onOpen}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="rounded-md bg-muted px-2 py-1 text-xs font-medium text-muted-foreground">
            {product.category}
          </span>
          <h3 className="mt-3 text-base font-semibold leading-6 text-foreground">{product.name}</h3>
        </div>
        <span className="text-base font-semibold text-foreground">¥{product.price}</span>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-3 text-sm">
        <Stat label="佣金" value={`${product.commissionRate}%`} />
        <Stat label="热度" value={`${product.heatScore}`} />
        <Stat label="趋势" value={product.trendTag} />
      </div>

      <p className="mt-4 text-sm leading-6 text-muted-foreground">{product.reason}</p>

      <div className="mt-4 flex flex-wrap gap-2">
        {product.contentFormats.map((format) => (
          <span key={format} className="rounded-md bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700">
            {format}
          </span>
        ))}
        {product.styleTags.map((tag) => (
          <span key={tag} className="rounded-md border px-2 py-1 text-xs font-medium text-muted-foreground">
            {tag}
          </span>
        ))}
      </div>

      <div className="mt-5 grid grid-cols-3 gap-2">
        <ActionButton icon={<FileText className="h-4 w-4" />} label="生成图文" />
        <ActionButton icon={<Video className="h-4 w-4" />} label="生成视频" />
        <ActionButton icon={<Bookmark className="h-4 w-4" />} label="收藏" />
      </div>
    </article>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md bg-muted p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 truncate text-sm font-semibold text-foreground">{value}</p>
    </div>
  );
}

function ActionButton({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <button
      className="inline-flex h-9 items-center justify-center gap-1 rounded-md border bg-white px-2 text-xs font-medium text-foreground transition-colors hover:bg-muted"
      onClick={(event) => event.stopPropagation()}
      type="button"
    >
      {icon}
      {label}
    </button>
  );
}

function ProductDetailDialog({ product, onClose }: { product: Product; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 px-4 py-6 sm:items-center">
      <div className="w-full max-w-2xl rounded-lg border bg-white shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b p-5">
          <div>
            <p className="text-sm font-medium text-muted-foreground">{product.category}</p>
            <h2 className="mt-1 text-xl font-semibold text-foreground">{product.name}</h2>
          </div>
          <button
            aria-label="关闭商品详情"
            className="flex h-9 w-9 items-center justify-center rounded-md border text-muted-foreground hover:bg-muted hover:text-foreground"
            onClick={onClose}
            type="button"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[75vh] space-y-5 overflow-y-auto p-5">
          <div className="grid gap-3 sm:grid-cols-4">
            <Stat label="价格" value={`¥${product.price}`} />
            <Stat label="佣金比例" value={`${product.commissionRate}%`} />
            <Stat label="热度分" value={`${product.heatScore}`} />
            <Stat label="趋势标签" value={product.trendTag} />
          </div>

          <DetailBlock title="推荐达人类型" items={[product.creatorType]} />
          <DetailBlock title="适合卖点" items={product.sellingPoints} />
          <DetailBlock title="内容切入角度" items={product.angles} />
          <DetailBlock title="风险提示" items={[product.riskNote]} muted />
        </div>
      </div>
    </div>
  );
}

function DetailBlock({ title, items, muted = false }: { title: string; items: string[]; muted?: boolean }) {
  return (
    <div>
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      <div className="mt-2 space-y-2">
        {items.map((item) => (
          <div
            key={item}
            className={cn(
              "rounded-md border p-3 text-sm leading-6",
              muted ? "bg-amber-50 text-amber-800" : "bg-background text-foreground",
            )}
          >
            {item}
          </div>
        ))}
      </div>
    </div>
  );
}
