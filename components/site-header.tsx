import Link from "next/link";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-white/70 bg-white/80 shadow-[0_1px_0_rgba(15,23,42,0.04)] backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
        <Link className="group flex min-w-0 items-center gap-3" href="/">
          <span className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-brand-navy text-sm font-semibold text-white shadow-glow">
            <span className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(6,182,212,0.85),transparent_42%),linear-gradient(135deg,rgba(37,99,235,0.95),rgba(11,18,32,1))]" />
            <span className="relative">AI</span>
          </span>
          <span className="min-w-0">
            <span className="block truncate text-base font-semibold leading-5 text-ink">
              沙兄的AI资讯站
            </span>
            <span className="hidden text-xs leading-5 text-muted sm:block">
              AI商业化 / AI带货 / 跨境电商
            </span>
          </span>
        </Link>
        <nav className="flex items-center rounded-full border border-line/80 bg-white/70 p-1 text-sm font-medium text-muted shadow-sm">
          <Link
            className="rounded-full px-3 py-1.5 transition hover:bg-brand-soft hover:text-brand-blue"
            href="/"
          >
            首页
          </Link>
          <Link
            className="rounded-full px-3 py-1.5 transition hover:bg-brand-soft hover:text-brand-blue"
            href="/articles"
          >
            资讯库
          </Link>
        </nav>
      </div>
    </header>
  );
}
