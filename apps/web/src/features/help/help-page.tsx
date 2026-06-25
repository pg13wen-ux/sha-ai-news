import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BadgeHelp,
  CheckCircle2,
  FileText,
  FlaskConical,
  Layers3,
  PenLine,
  Shirt,
  Sparkles,
  TrendingUp,
  Wand2,
} from "lucide-react";

const capabilities = [
  { title: "内容工厂", description: "根据商品、卖点和人群生成图文文案或短视频脚本。", icon: Sparkles },
  { title: "AI仿写", description: "迁移参考内容的结构和表达节奏，生成新的带货方案。", icon: PenLine },
  { title: "爆款拆解", description: "拆解 Hook、痛点、商品展示、CTA 和可复用模板。", icon: TrendingUp },
  { title: "搭配助手", description: "围绕服饰单品、身材、风格和场景生成穿搭内容。", icon: Shirt },
  { title: "AI提示词", description: "生成或反推适合图文带货的 AI 作图提示词。", icon: Wand2 },
];

const workflows = [
  { title: "图文带货", steps: ["选品", "内容工厂", "AI提示词", "发布测试"] },
  { title: "视频带货", steps: ["爆款拆解", "AI仿写", "内容工厂", "发布测试"] },
  { title: "服饰带货", steps: ["搭配助手", "内容工厂", "AI提示词"] },
];

const notes = [
  "每个新用户免费 10 次 AI 生成额度。",
  "AI 内容仅供参考，发布前需要人工审核。",
  "不要直接搬运他人内容，也不要鼓励洗稿。",
  "不要生成违规、虚假宣传或绝对化承诺。",
  "发现问题后，到“自测反馈”记录输入、输出和改进建议。",
];

const faqs = [
  {
    question: "为什么提示额度用完？",
    answer: "当前账号的 AI 已用次数达到总额度后，生成接口会停止服务。可以到会员中心购买套餐，当前为 mock 支付闭环。",
  },
  {
    question: "为什么显示备用生成结果？",
    answer: "当 DeepSeek 或 OpenAI 暂不可用、缺少 Key 或请求失败时，系统会返回 fallback_mock，保证页面不崩溃。",
  },
  {
    question: "为什么图片识别暂不支持？",
    answer: "当前视觉 provider 默认关闭。上传图片时会优雅退回文字反推，后续可接入支持识图的模型。",
  },
  {
    question: "如何复制结果？",
    answer: "在各 AI 页面结果区点击“复制”按钮，系统会复制标题、正文、脚本、提示词和合规提醒等关键字段。",
  },
  {
    question: "如何购买套餐？",
    answer: "进入会员中心选择套餐，创建订单后点击模拟支付成功。MVP 阶段暂不接真实微信支付。",
  },
];

const quickLinks = [
  { href: "/content-factory", label: "去内容工厂", icon: Sparkles },
  { href: "/viral-analysis", label: "去爆款拆解", icon: TrendingUp },
  { href: "/outfit-assistant", label: "去搭配助手", icon: Shirt },
  { href: "/prompt-engine", label: "去AI提示词", icon: Wand2 },
  { href: "/feedback-lab", label: "去自测反馈", icon: FlaskConical },
];

export function HelpPage() {
  return (
    <section className="space-y-6">
      <div className="rounded-lg border bg-white p-6 shadow-sm lg:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-md bg-muted px-3 py-1 text-sm font-medium text-muted-foreground">
              <BadgeHelp className="h-4 w-4" />
              内测使用指南
            </div>
            <h1 className="mt-4 text-2xl font-semibold tracking-normal text-foreground sm:text-3xl">
              先跑通一条内容链路，再决定哪里值得加码
            </h1>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-muted-foreground sm:text-base">
              抖货AI 适合用来快速生成、拆解和改写抖音图文带货与短视频带货内容。内测阶段建议小步测试，每次生成后都人工审核再发布。
            </p>
          </div>
          <Link
            className="primary-button px-4"
            href="/content-factory"
          >
            <Sparkles className="h-4 w-4" />
            快速开始
          </Link>
        </div>
      </div>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        {capabilities.map((item) => {
          const Icon = item.icon;

          return (
            <article key={item.title} className="rounded-lg border bg-white p-5 shadow-sm">
              <div className="flex h-10 w-10 items-center justify-center rounded-md bg-muted text-foreground">
                <Icon className="h-5 w-5" />
              </div>
              <h2 className="mt-4 text-base font-semibold text-foreground">{item.title}</h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{item.description}</p>
            </article>
          );
        })}
      </section>

      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <section className="rounded-lg border bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2">
            <Layers3 className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-semibold text-foreground">推荐使用流程</h2>
          </div>
          <div className="mt-5 space-y-4">
            {workflows.map((workflow) => (
              <article key={workflow.title} className="rounded-lg border bg-background p-4">
                <h3 className="text-sm font-semibold text-foreground">{workflow.title}</h3>
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {workflow.steps.map((step, index) => (
                    <div key={step} className="flex items-center gap-2">
                      <span className="rounded-md bg-white px-3 py-2 text-sm font-medium text-foreground ring-1 ring-border">
                        {step}
                      </span>
                      {index < workflow.steps.length - 1 ? <ArrowRight className="h-4 w-4 text-muted-foreground" /> : null}
                    </div>
                  ))}
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="rounded-lg border bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-amber-600" />
            <h2 className="text-lg font-semibold text-foreground">内测注意事项</h2>
          </div>
          <div className="mt-5 space-y-3">
            {notes.map((note) => (
              <div key={note} className="flex items-start gap-3 text-sm leading-6 text-muted-foreground">
                <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-emerald-600" />
                <span>{note}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="rounded-lg border bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2">
          <FileText className="h-5 w-5 text-primary" />
          <h2 className="text-lg font-semibold text-foreground">常见问题</h2>
        </div>
        <div className="mt-5 grid gap-4 lg:grid-cols-2">
          {faqs.map((faq) => (
            <article key={faq.question} className="rounded-lg border bg-background p-4">
              <h3 className="text-sm font-semibold text-foreground">{faq.question}</h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{faq.answer}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="rounded-lg border bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-foreground">快速开始</h2>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {quickLinks.map((item) => {
            const Icon = item.icon;

            return (
              <Link
                key={item.href}
                className="secondary-button px-4"
                href={item.href}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </div>
      </section>
    </section>
  );
}
