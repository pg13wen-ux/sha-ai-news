import type { NavigationItem } from "@/config/navigation";

export function PlaceholderPage({ page }: { page: NavigationItem }) {
  return (
    <section className="space-y-6">
      <div>
        <p className="text-sm font-medium text-muted-foreground">抖货AI</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-normal text-foreground sm:text-3xl">
          {page.title}
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-muted-foreground sm:text-base">
          {page.description}
        </p>
      </div>

      <div className="rounded-lg border bg-white p-8 shadow-sm">
        <div className="flex min-h-64 flex-col items-center justify-center text-center">
          <div className="rounded-md border bg-muted px-3 py-2 text-sm font-medium text-muted-foreground">
            模块占位
          </div>
          <h2 className="mt-4 text-lg font-semibold text-foreground">功能将在后续步骤逐步接入</h2>
          <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
            当前步骤只搭建后台布局、路由和基础容器，业务逻辑与 mock 数据会按模块单独实现。
          </p>
        </div>
      </div>
    </section>
  );
}
