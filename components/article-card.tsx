import Link from "next/link";
import type { ArticleListItem } from "@/lib/articles";
import { articleHref, formatDate } from "@/lib/articles";

type ArticleCardProps = {
  article: ArticleListItem;
  priority?: boolean;
};

export function ArticleCard({ article, priority = false }: ArticleCardProps) {
  const tags = article.articleTags.map((item) => item.tag).slice(0, 4);

  return (
    <article
      className={`group relative overflow-hidden rounded-2xl border border-line/80 bg-white/90 transition duration-200 hover:-translate-y-0.5 hover:border-brand-cyan/50 hover:shadow-card ${
        priority ? "shadow-soft" : "shadow-sm"
      }`}
    >
      {priority ? (
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-brand-blue via-accent to-brand-cyan" />
      ) : null}
      <div className={priority ? "p-5 sm:p-6" : "p-4 sm:p-5"}>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
          {article.category ? (
            <Link
              className="rounded-full border border-accent/20 bg-accent/10 px-2.5 py-1 font-medium text-accent transition hover:bg-accent hover:text-white"
              href={`/articles?category=${article.category.slug}`}
            >
              {article.category.name}
            </Link>
          ) : null}
          {article.isImportant ? (
            <span className="rounded-full border border-signal/20 bg-signal/10 px-2.5 py-1 font-medium text-[#9A5B00]">
              重要
            </span>
          ) : null}
          {priority ? (
            <span className="rounded-full border border-brand-blue/15 bg-brand-soft px-2.5 py-1 font-medium text-brand-blue">
              今日重点
            </span>
          ) : null}
          <time dateTime={(article.publishedAt ?? article.createdAt).toISOString()}>
            {formatDate(article.publishedAt ?? article.createdAt)}
          </time>
        </div>

        <h2
          className={
            priority
              ? "mt-4 text-2xl font-semibold leading-snug text-ink transition group-hover:text-brand-blue sm:text-3xl"
              : "mt-3 text-xl font-semibold leading-snug text-ink transition group-hover:text-brand-blue"
          }
        >
          <Link href={articleHref(article)}>{article.title}</Link>
        </h2>

        <p
          className={
            priority
              ? "mt-4 line-clamp-3 text-base leading-8 text-muted"
              : "mt-3 line-clamp-2 text-sm leading-7 text-muted sm:text-[15px]"
          }
        >
          {article.summary}
        </p>

        {tags.length > 0 ? (
          <div className="mt-4 flex flex-wrap gap-2">
            {tags.map((tag) => (
              <Link
                className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-brand-mint hover:text-brand-navy"
                href={`/articles?tag=${tag.slug}`}
                key={tag.id}
              >
                #{tag.name}
              </Link>
            ))}
          </div>
        ) : null}
      </div>
    </article>
  );
}
