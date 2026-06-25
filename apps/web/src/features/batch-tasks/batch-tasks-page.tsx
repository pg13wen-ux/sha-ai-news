"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Archive,
  ClipboardCopy,
  Download,
  Loader2,
  PlusCircle,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";

import { friendlyAiError } from "@/lib/ai-ui";
import { apiClient } from "@/lib/api-client";
import { createAsset } from "@/lib/assets";
import { useAuth } from "@/lib/auth-context";
import { copyToClipboard } from "@/lib/clipboard";
import { cn } from "@/lib/utils";

type BatchTaskType = "content-factory" | "rewrite" | "prompt-engine" | "outfit" | "product-research";
type BatchTaskStatus = "pending" | "running" | "completed" | "failed";

type BatchTaskItem = {
  id: string;
  itemIndex: number;
  status: BatchTaskStatus;
  outputPayload?: Record<string, unknown> | null;
  errorMessage?: string | null;
};

type BatchTask = {
  id: string;
  taskType: BatchTaskType;
  inputPayload: Record<string, unknown>;
  requestedCount: number;
  status: BatchTaskStatus;
  successCount: number;
  failedCount: number;
  createdAt: string;
  completedAt?: string | null;
  items: BatchTaskItem[];
};

const taskTypeOptions: { value: BatchTaskType; label: string }[] = [
  { value: "content-factory", label: "内容工厂" },
  { value: "rewrite", label: "AI仿写" },
  { value: "prompt-engine", label: "AI提示词" },
  { value: "outfit", label: "搭配助手" },
  { value: "product-research", label: "选品中心" },
];

const statusLabel: Record<BatchTaskStatus, string> = {
  pending: "排队中",
  running: "生成中",
  completed: "已完成",
  failed: "失败",
};

const statusClassName: Record<BatchTaskStatus, string> = {
  pending: "bg-slate-100 text-slate-700",
  running: "bg-sky-100 text-sky-700",
  completed: "bg-emerald-100 text-emerald-700",
  failed: "bg-red-100 text-red-700",
};

export function BatchTasksPage() {
  const { refreshUser } = useAuth();
  const [tasks, setTasks] = useState<BatchTask[]>([]);
  const [selectedTask, setSelectedTask] = useState<BatchTask | null>(null);
  const [taskType, setTaskType] = useState<BatchTaskType>("content-factory");
  const [requestedCount, setRequestedCount] = useState(5);
  const [productName, setProductName] = useState("女装高腰阔腿裤");
  const [category, setCategory] = useState("女装");
  const [sellingPoints, setSellingPoints] = useState("显腿长、遮胯、通勤日常都能穿");
  const [targetAudience, setTargetAudience] = useState("小个子女生、梨形身材女生");
  const [priceRange, setPriceRange] = useState("79-159");
  const [style, setStyle] = useState("通勤");
  const [scene, setScene] = useState("办公室通勤");
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [isCopying, setIsCopying] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const hasActiveTask = useMemo(
    () => tasks.some((task) => task.status === "pending" || task.status === "running"),
    [tasks],
  );

  useEffect(() => {
    void loadTasks();
  }, []);

  useEffect(() => {
    if (!hasActiveTask) {
      return;
    }

    const timer = window.setInterval(() => {
      void loadTasks(false);
    }, 3000);

    return () => window.clearInterval(timer);
  }, [hasActiveTask]);

  async function loadTasks(showLoading = true) {
    if (showLoading) {
      setIsLoading(true);
    }
    setError("");

    try {
      const response = await apiClient.get<{ tasks: BatchTask[] }>("/api/batch-tasks");
      setTasks(response.data.tasks);
      setSelectedTask((current) => {
        if (!current) {
          return current;
        }
        return response.data.tasks.find((task) => task.id === current.id) ?? current;
      });
    } catch (loadError) {
      setError(friendlyAiError(loadError, "加载批量任务"));
    } finally {
      if (showLoading) {
        setIsLoading(false);
      }
    }
  }

  async function createTask() {
    setIsCreating(true);
    setMessage("");
    setError("");

    try {
      const response = await apiClient.post<BatchTask>("/api/batch-tasks", {
        taskType,
        requestedCount,
        inputPayload: {
          productName,
          category,
          sellingPoints,
          targetAudience,
          priceRange,
          style,
          scene,
        },
      });
      setTasks((current) => [response.data, ...current.filter((task) => task.id !== response.data.id)]);
      setSelectedTask(response.data);
      setMessage(response.data.status === "completed" ? "批量任务已完成，额度已按成功条数扣除。" : "批量任务已创建，正在后台生成。");
      await refreshUser();
      await loadTasks(false);
    } catch (createError) {
      setError(friendlyAiError(createError, "创建批量任务"));
    } finally {
      setIsCreating(false);
    }
  }

  async function deleteTask(taskId: string) {
    setMessage("");
    setError("");

    try {
      await apiClient.delete(`/api/batch-tasks/${taskId}`);
      setTasks((current) => current.filter((task) => task.id !== taskId));
      setSelectedTask((current) => (current?.id === taskId ? null : current));
      setMessage("任务已删除。");
    } catch (deleteError) {
      setError(friendlyAiError(deleteError, "删除批量任务"));
    }
  }

  async function copyTaskResults(task: BatchTask) {
    setIsCopying(true);
    const copied = await copyToClipboard(formatTaskResults(task));
    setIsCopying(false);
    setMessage(copied ? "复制成功。" : "复制失败，请手动复制。");
  }

  async function exportTask(task: BatchTask, format: "txt" | "csv") {
    setMessage("");
    setError("");

    try {
      const response = await apiClient.get<Blob>(`/api/batch-tasks/${task.id}/export`, {
        params: { format },
        responseType: "blob",
      });
      downloadBlob(response.data, getExportFilename(response.headers["content-disposition"], task, format));
      setMessage(`已导出 ${format.toUpperCase()} 文件。`);
    } catch (exportError) {
      setError(friendlyAiError(exportError, "导出批量任务"));
    }
  }

  async function saveTaskToAsset(task: BatchTask) {
    setMessage("");
    setError("");

    try {
      await createAsset({
        title: `${taskTypeLabel(task.taskType)}批量任务结果`,
        assetType: "batch_result",
        category: String(task.inputPayload.category ?? "未分类"),
        tags: [taskTypeLabel(task.taskType), `${task.successCount}条成功`],
        source: "批量任务",
        contentPayload: task as unknown as Record<string, unknown>,
        summary: `批量任务：${task.requestedCount} 条，成功 ${task.successCount} 条，失败 ${task.failedCount} 条。`,
      });
      setMessage("已保存到素材库。");
    } catch (saveError) {
      setError(friendlyAiError(saveError, "保存到素材库"));
    }
  }

  return (
    <section className="space-y-6">
      <div className="section-card lg:p-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-sm font-medium text-muted-foreground">抖货AI 工作室效率台</p>
            <h1 className="mt-2 text-2xl font-semibold tracking-normal text-foreground sm:text-3xl">批量任务</h1>
            <p className="mt-3 text-sm leading-6 text-muted-foreground sm:text-base">
              批量创建内容工厂、AI仿写、提示词、搭配和选品任务，后台逐条生成并按成功条数扣额度。
            </p>
          </div>
          <button
            className="secondary-button h-10 px-4"
            onClick={() => loadTasks()}
            type="button"
          >
            <RefreshCw className="h-4 w-4" />
            刷新任务
          </button>
        </div>
      </div>

      {error ? <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm leading-6 text-red-700">{error}</div> : null}
      {message ? <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm leading-6 text-emerald-800">{message}</div> : null}

      <div className="grid gap-6 xl:grid-cols-[22rem_minmax(0,1fr)]">
        <Panel title="创建批量任务" description="单次最多 20 条；创建前会检查剩余额度。">
          <SelectField
            label="任务类型"
            value={taskType}
            onChange={(value) => setTaskType(value as BatchTaskType)}
            options={taskTypeOptions.map((item) => ({ value: item.value, label: item.label }))}
          />
          <Field label="批量数量">
            <input
              className="input"
              max={20}
              min={1}
              onChange={(event) => setRequestedCount(Number(event.target.value))}
              type="number"
              value={requestedCount}
            />
          </Field>
          <Field label="商品名">
            <input className="input" onChange={(event) => setProductName(event.target.value)} value={productName} />
          </Field>
          <Field label="类目">
            <input className="input" onChange={(event) => setCategory(event.target.value)} value={category} />
          </Field>
          <Field label="卖点">
            <textarea className="input min-h-24" onChange={(event) => setSellingPoints(event.target.value)} value={sellingPoints} />
          </Field>
          <Field label="目标人群">
            <input className="input" onChange={(event) => setTargetAudience(event.target.value)} value={targetAudience} />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="价格带">
              <input className="input" onChange={(event) => setPriceRange(event.target.value)} value={priceRange} />
            </Field>
            <Field label="风格">
              <input className="input" onChange={(event) => setStyle(event.target.value)} value={style} />
            </Field>
          </div>
          <Field label="场景">
            <input className="input" onChange={(event) => setScene(event.target.value)} value={scene} />
          </Field>
          <button
            className="primary-button h-11 w-full disabled:cursor-not-allowed disabled:opacity-70"
            disabled={isCreating}
            onClick={createTask}
            type="button"
          >
            {isCreating ? <Loader2 className="h-4 w-4 animate-spin" /> : <PlusCircle className="h-4 w-4" />}
            {isCreating ? "创建中..." : "创建批量任务"}
          </button>
        </Panel>

        <section className="space-y-4">
          <div className="section-card p-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <h2 className="text-lg font-semibold text-foreground">历史任务</h2>
                <p className="mt-1 text-sm text-muted-foreground">当前用户最近 {tasks.length} 条批量任务。</p>
              </div>
              {hasActiveTask ? (
                <span className="inline-flex items-center gap-2 rounded-md bg-sky-50 px-3 py-2 text-sm font-medium text-sky-700">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  自动刷新中
                </span>
              ) : null}
            </div>
          </div>

          {isLoading ? <LoadingList /> : tasks.length ? (
            <div className="space-y-3">
              {tasks.map((task) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  onCopy={() => copyTaskResults(task)}
                  onDelete={() => deleteTask(task.id)}
                  onOpen={() => setSelectedTask(task)}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-lg border bg-white p-10 text-center shadow-sm">
              <h3 className="text-lg font-semibold text-foreground">暂无历史任务</h3>
              <p className="mt-2 text-sm text-muted-foreground">创建第一个批量任务后，结果会显示在这里。</p>
            </div>
          )}
        </section>
      </div>

      {selectedTask ? (
        <TaskDetailDialog
          isCopying={isCopying}
          onClose={() => setSelectedTask(null)}
          onCopy={() => copyTaskResults(selectedTask)}
          onDelete={() => deleteTask(selectedTask.id)}
          onExport={(format) => exportTask(selectedTask, format)}
          onSaveAsset={() => saveTaskToAsset(selectedTask)}
          task={selectedTask}
        />
      ) : null}
    </section>
  );
}

function Panel({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <section className="section-card p-5">
      <h2 className="text-lg font-semibold text-foreground">{title}</h2>
      <p className="mt-1 text-sm leading-6 text-muted-foreground">{description}</p>
      <div className="mt-5 space-y-4">{children}</div>
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="grid gap-2">
      <span className="text-sm font-medium text-foreground">{label}</span>
      {children}
    </label>
  );
}

function SelectField({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <Field label={label}>
      <select className="input" onChange={(event) => onChange(event.target.value)} value={value}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </Field>
  );
}

function TaskRow({
  task,
  onOpen,
  onDelete,
  onCopy,
}: {
  task: BatchTask;
  onOpen: () => void;
  onDelete: () => void;
  onCopy: () => void;
}) {
  const progress = task.requestedCount > 0 ? Math.round(((task.successCount + task.failedCount) / task.requestedCount) * 100) : 0;

  return (
    <article className="section-card p-5 transition-colors hover:border-slate-300">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <button className="min-w-0 text-left" onClick={onOpen} type="button">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-semibold text-foreground">{taskTypeLabel(task.taskType)}批量任务</h3>
            <span className={cn("rounded-md px-2 py-1 text-xs font-medium", statusClassName[task.status])}>
              {statusLabel[task.status]}
            </span>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            {formatDate(task.createdAt)} · {task.requestedCount} 条 · {String(task.inputPayload.productName ?? "未命名商品")}
          </p>
        </button>
        <div className="flex flex-wrap gap-2">
          <IconButton icon={<ClipboardCopy className="h-4 w-4" />} label="复制全部结果" onClick={onCopy} />
          <IconButton danger icon={<Trash2 className="h-4 w-4" />} label="删除" onClick={onDelete} />
        </div>
      </div>
      <div className="mt-4 grid gap-3 text-sm sm:grid-cols-4">
        <SmallStat label="总数" value={`${task.requestedCount}`} />
        <SmallStat label="成功" value={`${task.successCount}`} />
        <SmallStat label="失败" value={`${task.failedCount}`} />
        <SmallStat label="进度" value={`${progress}%`} />
      </div>
      <div className="mt-4 h-2 rounded-full bg-muted">
        <div className="h-2 rounded-full bg-primary" style={{ width: `${progress}%` }} />
      </div>
    </article>
  );
}

function TaskDetailDialog({
  task,
  isCopying,
  onClose,
  onCopy,
  onDelete,
  onExport,
  onSaveAsset,
}: {
  task: BatchTask;
  isCopying: boolean;
  onClose: () => void;
  onCopy: () => void;
  onDelete: () => void;
  onExport: (format: "txt" | "csv") => void;
  onSaveAsset: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 px-4 py-6 sm:items-center">
      <div className="w-full max-w-4xl rounded-lg border bg-white shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b p-5">
          <div>
            <p className="text-sm font-medium text-muted-foreground">{taskTypeLabel(task.taskType)}</p>
            <h2 className="mt-1 text-xl font-semibold text-foreground">批量任务详情</h2>
          </div>
          <button
            aria-label="关闭任务详情"
            className="flex h-9 w-9 items-center justify-center rounded-md border text-muted-foreground hover:bg-muted hover:text-foreground"
            onClick={onClose}
            type="button"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[75vh] space-y-5 overflow-y-auto p-5">
          <div className="grid gap-3 sm:grid-cols-4">
            <SmallStat label="状态" value={statusLabel[task.status]} />
            <SmallStat label="总任务数" value={`${task.requestedCount}`} />
            <SmallStat label="成功数" value={`${task.successCount}`} />
            <SmallStat label="失败数" value={`${task.failedCount}`} />
          </div>
          <DetailBlock title="公共输入" content={formatPayload(task.inputPayload)} />
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-foreground">每条生成结果摘要</h3>
            {task.items.length ? task.items.map((item) => (
              <div key={item.id} className="rounded-lg border bg-background p-4 text-sm leading-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="font-semibold text-foreground">第 {item.itemIndex} 条</p>
                  <span className={cn("rounded-md px-2 py-1 text-xs font-medium", statusClassName[item.status])}>
                    {statusLabel[item.status]}
                  </span>
                </div>
                <p className="mt-2 text-muted-foreground">{item.errorMessage || summarizeOutput(item.outputPayload)}</p>
              </div>
            )) : <p className="text-sm text-muted-foreground">暂无子任务。</p>}
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              className="secondary-button px-4"
              onClick={onCopy}
              type="button"
            >
              {isCopying ? <Loader2 className="h-4 w-4 animate-spin" /> : <ClipboardCopy className="h-4 w-4" />}
              复制全部结果
            </button>
            <button
              className="danger-button px-4"
              onClick={onSaveAsset}
              type="button"
            >
              <Archive className="h-4 w-4" />
              保存到素材库
            </button>
            <button
              className="secondary-button h-10 px-4"
              onClick={() => onExport("txt")}
              type="button"
            >
              <Download className="h-4 w-4" />
              导出 TXT
            </button>
            <button
              className="secondary-button h-10 px-4"
              onClick={() => onExport("csv")}
              type="button"
            >
              <Download className="h-4 w-4" />
              导出 CSV
            </button>
            <button
              className="secondary-button h-10 px-4"
              onClick={onDelete}
              type="button"
            >
              <Trash2 className="h-4 w-4" />
              删除任务
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function SmallStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md bg-muted px-3 py-2">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 font-semibold text-foreground">{value}</p>
    </div>
  );
}

function IconButton({ danger = false, icon, label, onClick }: { danger?: boolean; icon: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button
      className={cn(danger ? "danger-button h-9 min-h-9 px-3" : "secondary-button h-9 min-h-9 px-3")}
      onClick={onClick}
      type="button"
    >
      {icon}
      {label}
    </button>
  );
}

function DetailBlock({ title, content }: { title: string; content: string }) {
  return (
    <div className="rounded-lg border bg-background p-4 text-sm leading-6 text-foreground">
      <p className="font-semibold">{title}</p>
      <p className="mt-2 whitespace-pre-wrap">{content}</p>
    </div>
  );
}

function LoadingList() {
  return (
    <div className="space-y-3">
      {Array.from({ length: 3 }, (_, index) => (
        <div key={index} className="h-32 animate-pulse rounded-lg border bg-muted" />
      ))}
    </div>
  );
}

function taskTypeLabel(value: BatchTaskType) {
  return taskTypeOptions.find((item) => item.value === value)?.label ?? value;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function formatPayload(payload: Record<string, unknown>) {
  return Object.entries(payload)
    .map(([key, value]) => `${key}: ${formatValue(value)}`)
    .join("\n");
}

function formatValue(value: unknown): string {
  if (Array.isArray(value)) {
    return value.map(formatValue).join("、");
  }
  if (value && typeof value === "object") {
    return JSON.stringify(value, null, 2);
  }
  if (value === null || value === undefined || value === "") {
    return "暂无";
  }
  return String(value);
}

function summarizeOutput(output: Record<string, unknown> | null | undefined) {
  if (!output) {
    return "暂无输出。";
  }

  const generatedItems = output.generatedItems;
  if (Array.isArray(generatedItems) && generatedItems[0] && typeof generatedItems[0] === "object") {
    return String((generatedItems[0] as Record<string, unknown>).title ?? "内容已生成");
  }

  const prompts = output.prompts;
  if (Array.isArray(prompts) && prompts[0] && typeof prompts[0] === "object") {
    return String((prompts[0] as Record<string, unknown>).title ?? "提示词已生成");
  }

  const outfits = output.outfits;
  if (Array.isArray(outfits) && outfits[0] && typeof outfits[0] === "object") {
    return String((outfits[0] as Record<string, unknown>).title ?? "搭配方案已生成");
  }

  const recommendations = output.recommendations;
  if (Array.isArray(recommendations) && recommendations[0] && typeof recommendations[0] === "object") {
    return String((recommendations[0] as Record<string, unknown>).productName ?? "选品建议已生成");
  }

  if (output.analysis && typeof output.analysis === "object") {
    return "竞品分析已生成";
  }

  return JSON.stringify(output, null, 2);
}

function formatTaskResults(task: BatchTask) {
  return [
    `${taskTypeLabel(task.taskType)}批量任务`,
    `状态：${statusLabel[task.status]}`,
    `总数：${task.requestedCount}`,
    `成功：${task.successCount}`,
    `失败：${task.failedCount}`,
    "",
    ...task.items.map((item) => `第 ${item.itemIndex} 条（${statusLabel[item.status]}）\n${item.errorMessage || formatValue(item.outputPayload)}`),
  ].join("\n\n");
}

function downloadBlob(blob: Blob, filename: string) {
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);
}

function getExportFilename(contentDisposition: unknown, task: BatchTask, format: "txt" | "csv") {
  if (typeof contentDisposition === "string") {
    const match = contentDisposition.match(/filename=([^;]+)/);
    if (match?.[1]) {
      return match[1].replaceAll('"', "");
    }
  }

  return `batch-task-${formatDateForFilename(task.createdAt)}-${task.id.slice(0, 8)}.${format}`;
}

function formatDateForFilename(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "export";
  }
  const pad = (input: number) => String(input).padStart(2, "0");
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}${pad(date.getHours())}${pad(date.getMinutes())}`;
}
