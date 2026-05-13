import Link from "next/link";
import type { ReactNode } from "react";
import type { Category, Tag } from "@prisma/client";

type SearchFiltersProps = {
  categories: Category[];
  tags: Tag[];
  query?: string;
  category?: string;
  tag?: string;
};

function searchParamsFor(params: Record<string, string | undefined>) {
  const searchParams = new URLSearchParams();

  for (const [key, value] of Object.entries(params)) {
    if (value) {
      searchParams.set(key, value);
    }
  }

  const nextQuery = searchParams.toString();
  return nextQuery ? `/articles?${nextQuery}` : "/articles";
}

export function SearchFilters({
  categories,
  tags,
  query,
  category,
  tag
}: SearchFiltersProps) {
  return (
    <section className="rounded-2xl border border-white/70 bg-white/85 p-4 shadow-card backdrop-blur sm:p-5">
      <form action="/articles" className="flex flex-col gap-3 sm:flex-row">
        <input
          className="min-h-12 flex-1 rounded-xl border border-line bg-paper/80 px-4 text-sm text-ink outline-none transition placeholder:text-slate-400 focus:border-accent focus:bg-white focus:ring-4 focus:ring-accent/10"
          defaultValue={query}
          name="q"
          placeholder="搜索标题、摘要或正文"
          type="search"
        />
        {category ? <input name="category" type="hidden" value={category} /> : null}
        {tag ? <input name="tag" type="hidden" value={tag} /> : null}
        <button
          className="min-h-12 rounded-xl bg-brand-navy px-6 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-brand-blue hover:shadow-card"
          type="submit"
        >
          搜索
        </button>
      </form>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <FilterGroup title="分类">
          <FilterLink active={!category} href={searchParamsFor({ q: query, tag })}>
            全部
          </FilterLink>
          {categories.map((item) => (
            <FilterLink
              active={category === item.slug}
              href={searchParamsFor({ q: query, category: item.slug, tag })}
              key={item.id}
            >
              {item.name}
            </FilterLink>
          ))}
        </FilterGroup>

        <FilterGroup title="标签">
          <FilterLink active={!tag} href={searchParamsFor({ q: query, category })}>
            全部
          </FilterLink>
          {tags.map((item) => (
            <FilterLink
              active={tag === item.slug}
              href={searchParamsFor({ q: query, category, tag: item.slug })}
              key={item.id}
            >
              {item.name}
            </FilterLink>
          ))}
        </FilterGroup>
      </div>
    </section>
  );
}

function FilterGroup({
  title,
  children
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div>
      <p className="text-sm font-semibold text-ink">{title}</p>
      <div className="mt-2 flex max-h-28 flex-wrap gap-2 overflow-hidden">
        {children}
      </div>
    </div>
  );
}

function FilterLink({
  active,
  href,
  children
}: {
  active: boolean;
  href: string;
  children: ReactNode;
}) {
  return (
    <Link
      className={`rounded-full border px-3 py-1.5 text-sm transition ${
        active
          ? "border-accent bg-accent text-white shadow-sm"
          : "border-line bg-white text-muted hover:border-brand-cyan hover:bg-brand-soft hover:text-brand-blue"
      }`}
      href={href}
    >
      {children}
    </Link>
  );
}
