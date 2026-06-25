import { LucideIcon } from "lucide-react";
import type React from "react";

import { cn } from "@/lib/utils";

export function PageHeader({
  eyebrow,
  title,
  description,
  icon: Icon,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  icon?: LucideIcon;
  action?: React.ReactNode;
}) {
  return (
    <div className="section-card lg:p-8">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          {eyebrow ? (
            <div className="page-kicker">
              {Icon ? <Icon className="h-4 w-4" /> : null}
              {eyebrow}
            </div>
          ) : null}
          <h1 className="mt-4 text-2xl font-semibold tracking-normal text-foreground sm:text-3xl">{title}</h1>
          {description ? <p className="mt-3 text-sm leading-6 text-muted-foreground sm:text-base">{description}</p> : null}
        </div>
        {action}
      </div>
    </div>
  );
}

export function SectionCard({ className, children }: { className?: string; children: React.ReactNode }) {
  return <section className={cn("section-card", className)}>{children}</section>;
}

export function StatCard({
  label,
  value,
  helper,
  icon: Icon,
}: {
  label: string;
  value: string;
  helper?: string;
  icon?: LucideIcon;
}) {
  return (
    <article className="section-card p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-muted-foreground">{label}</p>
          <p className="mt-3 text-2xl font-semibold tracking-normal text-foreground">{value}</p>
          {helper ? <p className="mt-2 text-sm text-muted-foreground">{helper}</p> : null}
        </div>
        {Icon ? <div className="rounded-xl bg-gradient-to-br from-indigo-50 to-cyan-50 p-2 text-primary"><Icon className="h-5 w-5" /></div> : null}
      </div>
    </article>
  );
}

export function EmptyState({ title, description }: { title: string; description?: string }) {
  return (
    <div className="empty-state">
      <p className="font-semibold text-foreground">{title}</p>
      {description ? <p className="mt-1">{description}</p> : null}
    </div>
  );
}

export function FormSection({
  title,
  description,
  children,
  action,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <SectionCard className="p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-foreground">{title}</h2>
          {description ? <p className="mt-1 text-sm leading-6 text-muted-foreground">{description}</p> : null}
        </div>
        {action}
      </div>
      <div className="mt-5 space-y-4">{children}</div>
    </SectionCard>
  );
}

export function HistoryItem({
  active = false,
  label,
  title,
  time,
  onRestore,
  onDelete,
}: {
  active?: boolean;
  label: string;
  title: string;
  time: string;
  onRestore: () => void;
  onDelete?: () => void;
}) {
  return (
    <article className={cn("rounded-xl border p-3 transition-all", active ? "border-violet-400/50 bg-violet-500/20 text-slate-50 shadow-lg shadow-violet-950/25" : "border-slate-700/80 bg-slate-900/80 hover:border-violet-400/40 hover:shadow-md")}>
      <button className="block w-full text-left" onClick={onRestore} type="button">
        <StatusBadge>{label}</StatusBadge>
        <h3 className="mt-2 line-clamp-2 text-sm font-semibold">{title}</h3>
        <p className={cn("mt-1 text-xs", active ? "text-slate-300" : "text-muted-foreground")}>{time}</p>
      </button>
      {onDelete ? (
        <button className={cn("danger-button mt-3 h-8 min-h-8 px-2 text-xs", active && "border-red-300/50 bg-red-500/10 text-red-200")} onClick={onDelete} type="button">
          删除
        </button>
      ) : null}
    </article>
  );
}

export function StatusBadge({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "neutral" | "success" | "warning" | "danger" }) {
  return (
    <span
      className={cn(
        "status-badge",
        tone === "success" && "border-emerald-400/50 bg-emerald-500/10 text-emerald-300",
        tone === "warning" && "border-amber-400/50 bg-amber-500/10 text-amber-300",
        tone === "danger" && "border-red-400/50 bg-red-500/10 text-red-300",
      )}
    >
      {children}
    </span>
  );
}
