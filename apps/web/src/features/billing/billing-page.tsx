"use client";

import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { Check, Loader2, QrCode, RefreshCw, Sparkles, Zap } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";

import { friendlyAiError } from "@/lib/ai-ui";
import { apiClient } from "@/lib/api-client";
import { trackAnalyticsEvent } from "@/lib/analytics";
import { useAuth } from "@/lib/auth-context";
import { cn } from "@/lib/utils";

type Plan = {
  id: string;
  name: string;
  price: number;
  quota: number;
  description: string;
  isTrial: boolean;
};

type Order = {
  id: string;
  orderNo: string;
  plan: string;
  amount: number;
  status: "pending" | "paid" | "failed" | "cancelled";
  paymentProvider: string;
  paymentTxnId?: string | null;
  createdAt: string;
  paidAt?: string | null;
};

type CreateOrderResponse = {
  order: Order;
  paymentProvider: string;
  qrCodeUrl: string;
  codeUrl?: string;
  orderId: string;
  orderNo: string;
  status: Order["status"];
};

const statusLabel: Record<Order["status"], string> = {
  pending: "待支付",
  paid: "已支付",
  failed: "支付失败",
  cancelled: "已取消",
};

const PAYMENT_POLL_INTERVAL_MS = 3000;
const PAYMENT_POLL_TIMEOUT_MS = 5 * 60 * 1000;

export function BillingPage() {
  const { user, refreshUser } = useAuth();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [activePayment, setActivePayment] = useState<CreateOrderResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [processingPlan, setProcessingPlan] = useState("");
  const [isConfirming, setIsConfirming] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const activePaymentUrl = activePayment?.codeUrl || activePayment?.qrCodeUrl;
  const pollingOrderId =
    activePayment?.paymentProvider === "wechat" && activePayment.order.status === "pending"
      ? activePayment.order.id
      : "";

  useEffect(() => {
    void loadBilling();
  }, []);

  useEffect(() => {
    if (!pollingOrderId) {
      return;
    }

    const orderId = pollingOrderId;
    const startedAt = Date.now();
    let isStopped = false;
    let timer: number | undefined;

    async function pollPaymentStatus() {
      if (Date.now() - startedAt >= PAYMENT_POLL_TIMEOUT_MS) {
        setMessage("支付超时，请重新下单或手动刷新");
        if (timer) {
          window.clearInterval(timer);
        }
        return;
      }

      try {
        const response = await apiClient.get<{ order: Order }>(`/api/orders/${orderId}`);
        if (isStopped) {
          return;
        }

        setActivePayment((currentPayment) => {
          if (!currentPayment || currentPayment.order.id !== orderId) {
            return currentPayment;
          }

          return {
            ...currentPayment,
            order: response.data.order,
            status: response.data.order.status,
          };
        });

        if (response.data.order.status === "paid") {
          window.clearInterval(timer);
          setMessage("支付成功，AI 额度已到账。");
          await trackAnalyticsEvent("order_paid", { orderNo: response.data.order.orderNo, plan: response.data.order.plan });
          await refreshUser();
          await loadOrders();
        }
      } catch {
        // Keep polling. Manual refresh still shows detailed errors if the user needs it.
      }
    }

    timer = window.setInterval(() => {
      void pollPaymentStatus();
    }, PAYMENT_POLL_INTERVAL_MS);

    return () => {
      isStopped = true;
      if (timer) {
        window.clearInterval(timer);
      }
    };
  }, [pollingOrderId, refreshUser]);

  async function loadBilling() {
    setIsLoading(true);
    setError("");

    try {
      const [plansResponse, ordersResponse] = await Promise.all([
        apiClient.get<{ plans: Plan[] }>("/api/plans"),
        apiClient.get<{ orders: Order[] }>("/api/orders/history"),
      ]);
      setPlans(plansResponse.data.plans);
      setOrders(ordersResponse.data.orders);
    } catch (loadError) {
      setError(friendlyAiError(loadError, "加载套餐和订单"));
    } finally {
      setIsLoading(false);
    }
  }

  async function loadOrders() {
    const response = await apiClient.get<{ orders: Order[] }>("/api/orders/history");
    setOrders(response.data.orders);
  }

  async function createPayment(plan: Plan) {
    if (plan.isTrial) {
      setMessage("trial 仅首次注册赠送，不可重复领取。");
      return;
    }

    setProcessingPlan(plan.id);
    setMessage("");
    setError("");

    try {
      const response = await apiClient.post<CreateOrderResponse>("/api/orders/create", { plan: plan.id });
      setActivePayment(response.data);
      await loadOrders();
    } catch (createError) {
      setError(friendlyAiError(createError, "创建订单"));
    } finally {
      setProcessingPlan("");
    }
  }

  async function confirmMockPayment() {
    if (!activePayment) {
      return;
    }

    setIsConfirming(true);
    setMessage("");
    setError("");

    try {
      const response = await apiClient.post<{ order: Order }>("/api/orders/confirm", {
        orderNo: activePayment.order.orderNo,
      });
      setActivePayment({ ...activePayment, order: response.data.order, status: response.data.order.status });
      setMessage("支付确认成功，AI 额度已到账。");
      await refreshUser();
      await loadOrders();
    } catch (confirmError) {
      setError(friendlyAiError(confirmError, "确认支付"));
    } finally {
      setIsConfirming(false);
    }
  }

  async function refreshPaymentStatus() {
    if (!activePayment) {
      return;
    }

    setIsConfirming(true);
    setMessage("");
    setError("");

    try {
      const response = await apiClient.get<{ order: Order }>(`/api/orders/${activePayment.order.id}`);
      setActivePayment({ ...activePayment, order: response.data.order, status: response.data.order.status });
      if (response.data.order.status === "paid") {
        setMessage("支付已到账，AI 额度已刷新。");
        await trackAnalyticsEvent("order_paid", { orderNo: response.data.order.orderNo, plan: response.data.order.plan });
        await refreshUser();
      } else {
        setMessage("订单仍待支付，完成扫码后可再次刷新。");
      }
      await loadOrders();
    } catch (statusError) {
      setError(friendlyAiError(statusError, "刷新支付状态"));
    } finally {
      setIsConfirming(false);
    }
  }

  return (
    <section className="space-y-6">
      <div className="rounded-lg border bg-white p-6 shadow-sm lg:p-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-sm font-medium text-muted-foreground">抖货 AI 额度中心</p>
            <h1 className="mt-2 text-2xl font-semibold tracking-normal text-foreground sm:text-3xl">会员中心</h1>
            <p className="mt-3 text-sm leading-6 text-muted-foreground sm:text-base">
              购买 AI 生成额度。支持 mock 支付闭环，也支持微信 Native 扫码支付。
            </p>
          </div>
          <button
            className="secondary-button px-4"
            onClick={loadBilling}
            type="button"
          >
            <RefreshCw className="h-4 w-4" />
            刷新订单
          </button>
        </div>
      </div>

      {error ? <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm leading-6 text-red-700">{error}</div> : null}
      {message ? <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm leading-6 text-emerald-800">{message}</div> : null}

      <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
        <section className="rounded-lg border bg-slate-950 p-6 text-white shadow-sm">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-white/60">当前套餐</p>
              <h2 className="mt-2 text-3xl font-semibold">{user?.plan ?? "trial"}</h2>
              <p className="mt-2 text-white/70">购买套餐会累加 AI 次数，并把当前 plan 更新为最新购买套餐。</p>
            </div>
            <span className="rounded-md bg-emerald-400/15 px-3 py-1 text-sm font-medium text-emerald-200">可用</span>
          </div>
          <div className="mt-6">
            <QuotaBar label="AI 额度" used={user?.ai_quota_used ?? 0} total={user?.ai_quota_total ?? 0} />
          </div>
        </section>

        <section className="rounded-lg border bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-foreground">支付说明</h2>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <InfoCard icon={<QrCode className="h-5 w-5" />} title="微信 Native 扫码" content="PAYMENT_PROVIDER=wechat 时会调用微信 Native 下单并返回 codeUrl。" />
            <InfoCard icon={<Zap className="h-5 w-5" />} title="额度到账规则" content="支付成功回调后累加额度；重复通知不会重复到账。" />
          </div>
        </section>
      </div>

      <section className="rounded-lg border bg-white p-6 shadow-sm">
        <div>
          <h2 className="text-lg font-semibold text-foreground">套餐购买</h2>
          <p className="mt-1 text-sm text-muted-foreground">trial 免费 10 次；付费套餐按购买次数累加额度。</p>
        </div>
        <div className="mt-5 grid gap-4 lg:grid-cols-4">
          {isLoading ? <LoadingCards /> : plans.map((plan) => (
            <article
              key={plan.id}
              className={cn(
                "flex min-h-72 flex-col rounded-lg border p-5 shadow-sm",
                user?.plan === plan.id ? "border-primary bg-primary text-primary-foreground" : "bg-background",
              )}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-xl font-semibold">{plan.name}</h3>
                  {user?.plan === plan.id ? <span className="rounded-md bg-white/15 px-2 py-1 text-xs font-medium">当前</span> : null}
                </div>
                <p className={cn("mt-2 text-sm leading-6", user?.plan === plan.id ? "text-primary-foreground/75" : "text-muted-foreground")}>{plan.description}</p>
                <p className="mt-5 text-3xl font-semibold">{plan.price === 0 ? "免费" : `¥${plan.price}`}</p>
                <p className={cn("mt-2 text-sm", user?.plan === plan.id ? "text-primary-foreground/75" : "text-muted-foreground")}>AI 生成额度 {plan.quota} 次</p>
              </div>
              <div className="mt-5 space-y-3 text-sm">
                <Feature current={user?.plan === plan.id} text={plan.isTrial ? "仅首次注册赠送" : "购买后立即累加额度"} />
                <Feature current={user?.plan === plan.id} text={plan.isTrial ? "不可重复领取" : "当前套餐更新为本套餐"} />
              </div>
              <button
                className={cn(
                  "mt-auto disabled:cursor-not-allowed disabled:opacity-70",
                  user?.plan === plan.id ? "success-button px-4" : "primary-button px-4",
                )}
                disabled={plan.isTrial || Boolean(processingPlan)}
                onClick={() => createPayment(plan)}
                type="button"
              >
                {processingPlan === plan.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                {plan.isTrial ? "注册赠送" : "购买套餐"}
              </button>
            </article>
          ))}
        </div>
      </section>

      {activePayment ? (
        <section className="rounded-lg border bg-white p-6 shadow-sm">
          <div className="grid gap-5 lg:grid-cols-[17rem_1fr]">
            <div className="rounded-lg border bg-muted p-4 text-center">
              <div className="flex aspect-square items-center justify-center rounded-md bg-white p-4">
                {activePaymentUrl ? (
                  <QRCodeSVG
                    aria-label="微信支付二维码"
                    className="h-full w-full max-w-56"
                    includeMargin
                    level="M"
                    value={activePaymentUrl}
                  />
                ) : (
                  <QrCode className="h-16 w-16 text-muted-foreground" />
                )}
              </div>
              <p className="mt-3 text-sm font-medium text-foreground">
                {activePayment.paymentProvider === "wechat" ? "微信扫码支付" : "支付二维码"}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {activePaymentUrl ? "请使用微信扫一扫完成支付" : "当前订单未返回二维码链接"}
              </p>
            </div>
            <div>
              <h2 className="text-lg font-semibold text-foreground">待支付订单</h2>
              <div className="mt-4 grid gap-3 text-sm leading-6">
                <InfoLine label="订单号" value={activePayment.order.orderNo} />
                <InfoLine label="套餐" value={activePayment.order.plan} />
                <InfoLine label="金额" value={`¥${activePayment.order.amount}`} />
                <InfoLine label="支付方式" value={activePayment.paymentProvider} />
                <InfoLine label="状态" value={statusLabel[activePayment.order.status]} />
              </div>
              {activePayment.paymentProvider === "wechat" && activePayment.order.status === "pending" ? (
                <p className="mt-4 text-sm leading-6 text-muted-foreground">
                  已开启自动检查支付状态，最多等待 5 分钟。支付完成后额度会自动刷新。
                </p>
              ) : null}
              <div className="mt-5 flex flex-wrap gap-3">
                {activePayment.paymentProvider === "mock" ? (
                  <button
                    className="primary-button px-4 disabled:cursor-not-allowed disabled:opacity-70"
                    disabled={isConfirming || activePayment.order.status === "paid"}
                    onClick={confirmMockPayment}
                    type="button"
                  >
                    {isConfirming ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                    {activePayment.order.status === "paid" ? "已支付" : "模拟支付成功"}
                  </button>
                ) : null}
                <button
                  className="secondary-button px-4 disabled:cursor-not-allowed disabled:opacity-70"
                  disabled={isConfirming}
                  onClick={refreshPaymentStatus}
                  type="button"
                >
                  {isConfirming ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                  我已支付，刷新状态
                </button>
                <button
                  className="danger-button px-4 disabled:cursor-not-allowed disabled:opacity-70"
                  disabled={isConfirming}
                  onClick={() => setActivePayment(null)}
                  type="button"
                >
                  取消/关闭
                </button>
              </div>
            </div>
          </div>
        </section>
      ) : null}

      <section className="rounded-lg border bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-foreground">订单记录</h2>
        <div className="mt-5 overflow-hidden rounded-lg border">
          <div className="grid grid-cols-5 bg-muted px-4 py-3 text-xs font-medium text-muted-foreground">
            <span>时间</span>
            <span>套餐</span>
            <span>金额</span>
            <span>状态</span>
            <span>支付方式</span>
          </div>
          {orders.length ? orders.map((order) => (
            <div key={order.id} className="grid grid-cols-5 border-t px-4 py-3 text-sm text-foreground">
              <span>{formatDate(order.createdAt)}</span>
              <span>{order.plan}</span>
              <span>¥{order.amount}</span>
              <span>{statusLabel[order.status]}</span>
              <span>{order.paymentProvider}</span>
            </div>
          )) : (
            <div className="border-t px-4 py-6 text-sm text-muted-foreground">暂无订单</div>
          )}
        </div>
      </section>
    </section>
  );
}

function QuotaBar({ label, used, total }: { label: string; used: number; total: number }) {
  const percent = total > 0 ? Math.min((used / total) * 100, 100) : 0;

  return (
    <div>
      <div className="flex items-center justify-between text-sm">
        <span className="text-white/70">{label}</span>
        <span className="font-semibold">{used} / {total}</span>
      </div>
      <div className="mt-2 h-2 rounded-full bg-white/10">
        <div className="h-2 rounded-full bg-white" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

function InfoCard({ icon, title, content }: { icon: ReactNode; title: string; content: string }) {
  return (
    <div className="rounded-lg border bg-background p-4">
      <div className="flex items-center gap-2 text-foreground">
        {icon}
        <h3 className="text-sm font-semibold">{title}</h3>
      </div>
      <p className="mt-3 text-sm leading-6 text-muted-foreground">{content}</p>
    </div>
  );
}

function Feature({ current, text }: { current: boolean; text: string }) {
  return (
    <div className="flex items-start gap-2">
      <Check className={cn("mt-0.5 h-4 w-4", current ? "text-primary-foreground" : "text-emerald-600")} />
      <span>{text}</span>
    </div>
  );
}

function InfoLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid gap-1 sm:grid-cols-[6rem_1fr]">
      <span className="text-muted-foreground">{label}</span>
      <span className="break-all text-foreground">{value}</span>
    </div>
  );
}

function LoadingCards() {
  return Array.from({ length: 4 }, (_, index) => (
    <div key={index} className="h-72 animate-pulse rounded-lg border bg-muted" />
  ));
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}
