type EmptyStateProps = {
  title: string;
  description: string;
};

export function EmptyState({ title, description }: EmptyStateProps) {
  return (
    <div className="rounded-2xl border border-dashed border-line bg-white/80 px-5 py-12 text-center shadow-sm">
      <p className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-brand-soft text-sm font-semibold text-brand-blue">
        AI
      </p>
      <h2 className="mt-4 text-xl font-semibold text-ink">{title}</h2>
      <p className="mx-auto mt-3 max-w-xl text-sm leading-7 text-muted">
        {description}
      </p>
    </div>
  );
}
