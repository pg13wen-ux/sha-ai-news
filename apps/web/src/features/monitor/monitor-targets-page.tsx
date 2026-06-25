"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, Pause, Play, Plus, RefreshCw, Trash2 } from "lucide-react";

import { friendlyAiError } from "@/lib/ai-ui";
import { apiClient } from "@/lib/api-client";

import type { MonitorTarget } from "./monitor-types";


export function MonitorTargetsPage() {
  const [targets, setTargets] = useState<MonitorTarget[]>([]);
  const [targetType, setTargetType] = useState<"author" | "product">("author");
  const [targetId, setTargetId] = useState("");
  const [frequency, setFrequency] = useState(60);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");

  useEffect(() => { void loadTargets(); }, []);

  async function loadTargets() {
    setIsLoading(true);
    setError("");
    try {
      const response = await apiClient.get<{ targets: MonitorTarget[] }>("/api/monitor/targets");
      setTargets(response.data.targets);
    } catch (loadError) {
      setError(friendlyAiError(loadError, "加载监控目标"));
    } finally {
      setIsLoading(false);
    }
  }

  async function addTarget() {
    if (!targetId.trim()) { setError("请输入抖音达人或商品公开页面链接。"); return; }
    setIsSubmitting(true);
    setError("");
    try {
      await apiClient.post("/api/monitor/targets", { type: targetType, targetId: targetId.trim(), frequency });
      setTargetId("");
      await loadTargets();
    } catch (submitError) {
      setError(friendlyAiError(submitError, "添加监控目标"));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function updateTarget(target: MonitorTarget, changes: { frequency?: number; isActive?: boolean }) {
    setBusyId(target.id);
    setError("");
    try {
      await apiClient.patch(`/api/monitor/targets/${target.id}`, changes);
      await loadTargets();
    } catch (updateError) {
      setError(friendlyAiError(updateError, "更新监控目标"));
    } finally {
      setBusyId("");
    }
  }

  async function deleteTarget(target: MonitorTarget) {
    setBusyId(target.id);
    setError("");
    try {
      await apiClient.delete(`/api/monitor/targets/${target.id}`);
      await loadTargets();
    } catch (deleteError) {
      setError(friendlyAiError(deleteError, "删除监控目标"));
    } finally {
      setBusyId("");
    }
  }

  async function crawlNow(target: MonitorTarget) {
    setBusyId(target.id);
    setError("");
    try {
      await apiClient.post(`/api/monitor/targets/${target.id}/crawl-now`);
      await loadTargets();
    } catch (crawlError) {
      setError(friendlyAiError(crawlError, "触发立即采集"));
    } finally {
      setBusyId("");
    }
  }

  return (
    <section className="page-shell">
      <div className="section-card">
        <Link className="inline-flex items-center gap-2 text-sm font-semibold text-cyan-300" href="/monitor"><ArrowLeft className="h-4 w-4" />返回监控看板</Link>
        <div className="mt-5 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div><span className="page-kicker">监控配置</span><h1 className="mt-4 text-3xl font-semibold">管理监控目标</h1><p className="mt-2 text-sm leading-6 text-muted-foreground">最低采集频率为 30 分钟，连续失败 5 次会自动暂停。</p></div>
          <button className="secondary-button" onClick={loadTargets} type="button"><RefreshCw className="h-4 w-4" />刷新列表</button>
        </div>
      </div>

      {error ? <div className="rounded-xl border border-red-400/40 bg-red-500/10 p-4 text-sm text-red-200">{error}</div> : null}

      <section className="section-card">
        <div className="flex items-center gap-2"><Plus className="h-5 w-5 text-cyan-300" /><h2 className="text-lg font-semibold">添加监控目标</h2></div>
        <div className="mt-5 grid gap-4 lg:grid-cols-[9rem_minmax(0,1fr)_10rem_9rem]">
          <label className="grid gap-2"><span className="text-sm font-medium">目标类型</span><select className="input" onChange={(event) => setTargetType(event.target.value as "author" | "product")} value={targetType}><option value="author">达人</option><option value="product">商品</option></select></label>
          <label className="grid gap-2"><span className="text-sm font-medium">抖音公开页面链接</span><input className="input" onChange={(event) => setTargetId(event.target.value)} placeholder="https://www.douyin.com/user/..." value={targetId} /></label>
          <label className="grid gap-2"><span className="text-sm font-medium">采集频率</span><select className="input" onChange={(event) => setFrequency(Number(event.target.value))} value={frequency}><option value={30}>30 分钟</option><option value={60}>1 小时</option><option value={180}>3 小时</option><option value={360}>6 小时</option><option value={1440}>每天</option></select></label>
          <button className="primary-button self-end" disabled={isSubmitting} onClick={addTarget} type="button"><Plus className="h-4 w-4" />{isSubmitting ? "添加中" : "添加目标"}</button>
        </div>
      </section>

      <section className="section-card">
        <div className="flex items-center justify-between gap-3"><div><h2 className="text-lg font-semibold">当前目标</h2><p className="mt-1 text-sm text-muted-foreground">共 {targets.length} 个监控目标</p></div></div>
        <div className="mt-5 space-y-3">
          {isLoading ? <div className="h-28 animate-pulse rounded-xl bg-slate-800" /> : targets.length ? targets.map((target) => (
            <article className="rounded-xl border border-slate-700 bg-slate-800/60 p-4" key={target.id}>
              <div className="flex flex-col gap-4 xl:flex-row xl:items-center">
                <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><span className={target.isActive ? "success-badge" : "status-badge"}>{target.isActive ? "运行中" : "已暂停"}</span><span className="status-badge">{target.type === "author" ? "达人" : "商品"}</span></div><h3 className="mt-3 truncate text-base font-semibold">{target.name || target.targetId}</h3><p className="mt-1 truncate text-xs text-muted-foreground">最后采集：{target.lastCrawledAt ? formatDate(target.lastCrawledAt) : "尚未采集"}</p></div>
                <label className="flex items-center gap-2 text-sm text-muted-foreground"><span>频率</span><select className="input w-32" disabled={busyId === target.id} onChange={(event) => updateTarget(target, { frequency: Number(event.target.value) })} value={target.frequency}><option value={30}>30 分钟</option><option value={60}>1 小时</option><option value={180}>3 小时</option><option value={360}>6 小时</option><option value={1440}>每天</option></select></label>
                <div className="flex flex-wrap gap-2">
                  <button className="action-button" disabled={busyId === target.id || !target.isActive} onClick={() => crawlNow(target)} type="button"><Play className="h-4 w-4" />立即采集</button>
                  <button className="action-button" disabled={busyId === target.id} onClick={() => updateTarget(target, { isActive: !target.isActive })} type="button">{target.isActive ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}{target.isActive ? "暂停" : "启用"}</button>
                  <button className="danger-button h-10 min-h-10 px-3" disabled={busyId === target.id} onClick={() => deleteTarget(target)} type="button"><Trash2 className="h-4 w-4" />删除</button>
                </div>
              </div>
            </article>
          )) : <div className="empty-state">暂无监控目标。添加一个公开页面链接后，系统会按频率自动采集。</div>}
        </div>
      </section>
    </section>
  );
}

function formatDate(value: string) { return new Intl.DateTimeFormat("zh-CN", { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(value)); }
