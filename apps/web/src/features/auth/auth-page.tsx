"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckCircle2, Layers3, Loader2, LockKeyhole, Sparkles, Wand2 } from "lucide-react";

import { friendlyAiError } from "@/lib/ai-ui";
import { apiClient } from "@/lib/api-client";
import { AuthUser, useAuth } from "@/lib/auth-context";

type AuthResponse = {
  access_token: string;
  token_type: string;
  user: AuthUser;
};

const valuePoints = ["AI中枢", "选品中心", "内容工厂", "AI提示词", "批量任务"];

export function AuthPage({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isLogin = mode === "login";

  async function submit() {
    setIsSubmitting(true);
    setError("");

    try {
      const response = await apiClient.post<AuthResponse>(
        isLogin ? "/api/auth/login" : "/api/auth/register",
        isLogin ? { email, password } : { email, password, name, inviteCode },
      );

      login(response.data.access_token, response.data.user);
      router.replace("/dashboard");
    } catch (submitError) {
      setError(friendlyAiError(submitError, isLogin ? "登录" : "注册"));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#0F172A] px-4 py-10 text-white">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_18%_18%,rgba(124,58,237,0.34),transparent_30rem),radial-gradient(circle_at_78%_28%,rgba(6,182,212,0.24),transparent_28rem)]" />
      <section className="relative mx-auto grid min-h-[calc(100vh-5rem)] w-full max-w-6xl items-center gap-8 lg:grid-cols-[1.08fr_0.92fr]">
        <div className="space-y-8">
          <div className="inline-flex items-center gap-3 rounded-full border border-white/15 bg-white/10 px-4 py-2 text-sm font-semibold text-cyan-100 shadow-lg shadow-cyan-950/20 backdrop-blur">
            <Sparkles className="h-4 w-4" />
            DeepSeek 驱动 · AI带货内容工作台
          </div>

          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#7C3AED] to-[#06B6D4] text-white shadow-xl shadow-violet-950/30">
                <Layers3 className="h-6 w-6" />
              </div>
              <span className="text-2xl font-semibold">抖货AI</span>
            </div>
            <h1 className="mt-8 max-w-3xl text-4xl font-semibold leading-tight tracking-normal sm:text-5xl">
              给小团队用的深色 AI SaaS 带货工作台
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-8 text-slate-300">
              从选品方向、爆款拆解、AI仿写，到图文提示词和批量任务，把内容团队的内测流程放进一个干净的控制台。
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-5">
            {valuePoints.map((point) => (
              <div key={point} className="rounded-2xl border border-white/10 bg-white/10 p-4 text-sm leading-6 text-slate-200 backdrop-blur">
                <CheckCircle2 className="mb-3 h-5 w-5 text-cyan-300" />
                {point}
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-3xl border border-slate-700 bg-[#111827]/95 p-6 text-slate-50 shadow-2xl shadow-black/40 backdrop-blur">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="page-kicker">
                <LockKeyhole className="h-4 w-4" />
                {isLogin ? "账号登录" : "邀请码注册"}
              </p>
              <h2 className="mt-4 text-2xl font-semibold tracking-normal">
                {isLogin ? "欢迎回来" : "创建内测账号"}
              </h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                {isLogin ? "登录后进入工作台，继续管理内容和额度。" : "注册成功后自动获得 trial 套餐与 10 次免费额度。"}
              </p>
            </div>
            <Wand2 className="h-6 w-6 text-cyan-300" />
          </div>

          <div className="mt-6 grid gap-4">
            {!isLogin ? (
              <label className="grid gap-2">
                <span className="text-sm font-semibold text-foreground">昵称</span>
                <input className="input" onChange={(event) => setName(event.target.value)} value={name} />
              </label>
            ) : null}
            <label className="grid gap-2">
              <span className="text-sm font-semibold text-foreground">邮箱</span>
              <input className="input" onChange={(event) => setEmail(event.target.value)} type="email" value={email} />
            </label>
            <label className="grid gap-2">
              <span className="text-sm font-semibold text-foreground">密码</span>
              <input className="input" onChange={(event) => setPassword(event.target.value)} type="password" value={password} />
            </label>
            {!isLogin ? (
              <label className="grid gap-2">
                <span className="text-sm font-semibold text-foreground">内测邀请码</span>
                <input className="input" onChange={(event) => setInviteCode(event.target.value)} value={inviteCode} />
              </label>
            ) : null}
            {error ? <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm leading-6 text-red-200">{error}</div> : null}
            <button className="primary-button h-11" disabled={isSubmitting} onClick={submit} type="button">
              {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {isLogin ? "登录" : "注册并登录"}
            </button>
          </div>

          <p className="mt-5 text-center text-sm text-muted-foreground">
            {isLogin ? "还没有账号？" : "已有账号？"}
            <Link className="ml-1 font-semibold text-cyan-300 hover:underline" href={isLogin ? "/register" : "/login"}>
              {isLogin ? "去注册" : "去登录"}
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
