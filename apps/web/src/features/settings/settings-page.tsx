"use client";

import { useMemo, useState } from "react";
import {
  Bot,
  Building2,
  CheckCircle2,
  KeyRound,
  Loader2,
  Mail,
  MonitorSmartphone,
  Palette,
  Pencil,
  RotateCcw,
  Save,
  ShieldCheck,
  Smartphone,
  Trash2,
  User,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";

import data from "./settings-data.json";

type TabId = "account" | "team" | "ai" | "content" | "security";

type AccountForm = typeof data.account;

type AiForm = {
  defaultModel: string;
  defaultLanguage: string;
  defaultContentType: string;
  defaultCtaStrength: string;
  complianceReminder: boolean;
  structureMigrationReminder: boolean;
};

type ContentForm = {
  defaultIndustry: string;
  defaultStyle: string;
  defaultPersona: string;
  defaultOutputCount: number;
};

const tabs = data.tabs as Array<{ id: TabId; label: string }>;
const defaultAccount = data.account;
const defaultAi: AiForm = {
  defaultModel: data.aiPreferences.defaultModel,
  defaultLanguage: data.aiPreferences.defaultLanguage,
  defaultContentType: data.aiPreferences.defaultContentType,
  defaultCtaStrength: data.aiPreferences.defaultCtaStrength,
  complianceReminder: data.aiPreferences.complianceReminder,
  structureMigrationReminder: data.aiPreferences.structureMigrationReminder,
};
const defaultContent: ContentForm = {
  defaultIndustry: data.contentPreferences.defaultIndustry,
  defaultStyle: data.contentPreferences.defaultStyle,
  defaultPersona: data.contentPreferences.defaultPersona,
  defaultOutputCount: data.contentPreferences.defaultOutputCount,
};

export function SettingsPage() {
  const [activeTab, setActiveTab] = useState<TabId>("account");
  const [account, setAccount] = useState<AccountForm>(defaultAccount);
  const [ai, setAi] = useState<AiForm>(defaultAi);
  const [content, setContent] = useState<ContentForm>(defaultContent);
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");

  const activeTitle = useMemo(() => tabs.find((tab) => tab.id === activeTab)?.label ?? "设置", [activeTab]);

  function handleSave() {
    setIsSaving(true);
    setSaveMessage("");
    window.setTimeout(() => {
      setIsSaving(false);
      setSaveMessage("保存成功，mock 设置已更新");
    }, 800);
  }

  function handleReset() {
    setAccount(defaultAccount);
    setAi(defaultAi);
    setContent(defaultContent);
    setSaveMessage("已恢复默认 mock 状态");
  }

  return (
    <section className="space-y-6">
      <div className="rounded-lg border bg-white p-6 shadow-sm lg:p-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-sm font-medium text-muted-foreground">抖货AI 系统配置中心</p>
            <h1 className="mt-2 text-2xl font-semibold tracking-normal text-foreground sm:text-3xl">设置</h1>
            <p className="mt-3 text-sm leading-6 text-muted-foreground sm:text-base">
              管理账号信息、团队成员、AI偏好和系统配置
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <button
              className="primary-button px-4 disabled:cursor-not-allowed disabled:opacity-70"
              disabled={isSaving}
              onClick={handleSave}
              type="button"
            >
              {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {isSaving ? "保存中" : "保存设置"}
            </button>
            <button
              className="secondary-button px-4"
              onClick={handleReset}
              type="button"
            >
              <RotateCcw className="h-4 w-4" />
              重置修改
            </button>
          </div>
        </div>
        {saveMessage ? (
          <div className="mt-5 flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
            <CheckCircle2 className="h-4 w-4" />
            {saveMessage}
          </div>
        ) : null}
      </div>

      <div className="grid gap-6 xl:grid-cols-[16rem_minmax(0,1fr)]">
        <aside className="rounded-lg border bg-white p-3 shadow-sm">
          <div className="grid gap-2">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                className={cn(
                  "flex h-11 items-center justify-between rounded-md px-3 text-left text-sm font-medium transition-colors",
                  activeTab === tab.id
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
                onClick={() => setActiveTab(tab.id)}
                type="button"
              >
                {tab.label}
                {activeTab === tab.id ? <span className="h-2 w-2 rounded-full bg-white" /> : null}
              </button>
            ))}
          </div>
        </aside>

        <section className="space-y-6">
          <div className="flex items-center gap-3">
            <SectionIcon tabId={activeTab} />
            <div>
              <h2 className="text-xl font-semibold text-foreground">{activeTitle}</h2>
              <p className="mt-1 text-sm text-muted-foreground">当前为前端 mock 配置，不连接后端服务。</p>
            </div>
          </div>

          {activeTab === "account" ? <AccountSettings account={account} onChange={setAccount} /> : null}
          {activeTab === "team" ? <TeamSettings /> : null}
          {activeTab === "ai" ? <AiSettings ai={ai} onChange={setAi} /> : null}
          {activeTab === "content" ? <ContentSettings content={content} onChange={setContent} /> : null}
          {activeTab === "security" ? <SecuritySettings /> : null}
        </section>
      </div>
    </section>
  );
}

function SectionIcon({ tabId }: { tabId: TabId }) {
  const icons: Record<TabId, LucideIcon> = {
    account: User,
    team: Users,
    ai: Bot,
    content: Palette,
    security: ShieldCheck,
  };
  const Icon = icons[tabId];

  return (
    <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary text-primary-foreground">
      <Icon className="h-5 w-5" />
    </div>
  );
}

function AccountSettings({
  account,
  onChange,
}: {
  account: AccountForm;
  onChange: (account: AccountForm) => void;
}) {
  return (
    <Panel>
      <div className="grid gap-4 lg:grid-cols-2">
        <TextField label="昵称" value={account.nickname} onChange={(nickname) => onChange({ ...account, nickname })} icon={<User />} />
        <TextField label="邮箱" value={account.email} onChange={(email) => onChange({ ...account, email })} icon={<Mail />} />
        <TextField label="手机号" value={account.phone} onChange={(phone) => onChange({ ...account, phone })} icon={<Smartphone />} />
        <TextField
          label="公司/团队名称"
          value={account.companyName}
          onChange={(companyName) => onChange({ ...account, companyName })}
          icon={<Building2 />}
        />
      </div>
      <div className="mt-5 rounded-lg border bg-background p-5">
        <p className="text-sm font-medium text-muted-foreground">当前套餐</p>
        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-2xl font-semibold text-foreground">{account.currentPlan}</p>
            <p className="mt-1 text-sm text-muted-foreground">mock 套餐信息，仅用于界面展示。</p>
          </div>
          <span className="w-fit rounded-md bg-slate-950 px-3 py-1 text-sm font-medium text-white">已启用</span>
        </div>
      </div>
    </Panel>
  );
}

function TeamSettings() {
  return (
    <Panel>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-base font-semibold text-foreground">团队成员</h3>
          <p className="mt-1 text-sm text-muted-foreground">管理成员角色与访问状态，所有操作均为 mock。</p>
        </div>
        <button className="primary-button px-4" type="button">
          <UserPlus className="h-4 w-4" />
          邀请成员
        </button>
      </div>

      <div className="mt-5 overflow-hidden rounded-lg border">
        <div className="hidden grid-cols-[1fr_1.4fr_8rem_7rem_10rem_11rem] bg-muted px-4 py-3 text-xs font-medium text-muted-foreground lg:grid">
          <span>姓名</span>
          <span>邮箱</span>
          <span>角色</span>
          <span>状态</span>
          <span>最近登录</span>
          <span>操作</span>
        </div>
        {data.team.members.map((member) => (
          <div
            key={member.email}
            className="grid gap-3 border-t px-4 py-4 text-sm text-foreground lg:grid-cols-[1fr_1.4fr_8rem_7rem_10rem_11rem] lg:items-center lg:gap-0"
          >
            <span className="font-medium">{member.name}</span>
            <span className="text-muted-foreground">{member.email}</span>
            <span>{member.role}</span>
            <span>
              <StatusBadge status={member.status} />
            </span>
            <span className="text-muted-foreground">{member.lastLogin}</span>
            <span className="flex flex-wrap gap-2">
              <button className="action-button h-8 min-h-8 px-2" type="button">
                <Pencil className="h-3.5 w-3.5" />
                修改角色
              </button>
              <button className="danger-button h-8 min-h-8 px-2" type="button">
                <Trash2 className="h-3.5 w-3.5" />
                移除成员
              </button>
            </span>
          </div>
        ))}
      </div>
    </Panel>
  );
}

function AiSettings({ ai, onChange }: { ai: AiForm; onChange: (ai: AiForm) => void }) {
  return (
    <Panel>
      <div className="grid gap-5 lg:grid-cols-2">
        <SelectField
          label="默认模型"
          options={data.aiPreferences.models}
          value={ai.defaultModel}
          onChange={(defaultModel) => onChange({ ...ai, defaultModel })}
        />
        <SelectField
          label="默认生成语言"
          options={data.aiPreferences.languages}
          value={ai.defaultLanguage}
          onChange={(defaultLanguage) => onChange({ ...ai, defaultLanguage })}
        />
        <SegmentedField
          label="默认内容类型"
          options={data.aiPreferences.contentTypes}
          value={ai.defaultContentType}
          onChange={(defaultContentType) => onChange({ ...ai, defaultContentType })}
        />
        <SegmentedField
          label="默认 CTA 强度"
          options={data.aiPreferences.ctaStrengths}
          value={ai.defaultCtaStrength}
          onChange={(defaultCtaStrength) => onChange({ ...ai, defaultCtaStrength })}
        />
      </div>
      <div className="mt-5 grid gap-3 lg:grid-cols-2">
        <ToggleRow
          checked={ai.complianceReminder}
          description="生成内容前提示敏感词、功效承诺和平台规则风险。"
          label="开启合规提醒"
          onChange={(complianceReminder) => onChange({ ...ai, complianceReminder })}
        />
        <ToggleRow
          checked={ai.structureMigrationReminder}
          description="拆解爆款后提醒可迁移结构与适配场景。"
          label="开启结构迁移提醒"
          onChange={(structureMigrationReminder) => onChange({ ...ai, structureMigrationReminder })}
        />
      </div>
    </Panel>
  );
}

function ContentSettings({
  content,
  onChange,
}: {
  content: ContentForm;
  onChange: (content: ContentForm) => void;
}) {
  return (
    <Panel>
      <div className="grid gap-5 lg:grid-cols-2">
        <SelectField
          label="默认行业"
          options={data.contentPreferences.industries}
          value={content.defaultIndustry}
          onChange={(defaultIndustry) => onChange({ ...content, defaultIndustry })}
        />
        <SelectField
          label="默认风格"
          options={data.contentPreferences.styles}
          value={content.defaultStyle}
          onChange={(defaultStyle) => onChange({ ...content, defaultStyle })}
        />
        <SelectField
          label="默认人设"
          options={data.contentPreferences.personas}
          value={content.defaultPersona}
          onChange={(defaultPersona) => onChange({ ...content, defaultPersona })}
        />
        <SegmentedField
          label="默认输出数量"
          options={data.contentPreferences.outputCounts.map(String)}
          value={String(content.defaultOutputCount)}
          onChange={(defaultOutputCount) => onChange({ ...content, defaultOutputCount: Number(defaultOutputCount) })}
        />
      </div>
    </Panel>
  );
}

function SecuritySettings() {
  return (
    <div className="space-y-6">
      <Panel>
        <div className="grid gap-4 lg:grid-cols-2">
          <SecurityCard label="登录密码" value={data.security.loginPassword} action="修改密码" icon={<KeyRound className="h-5 w-5" />} />
          <SecurityCard label="两步验证" value={data.security.twoFactor} action="开启两步验证" icon={<ShieldCheck className="h-5 w-5" />} />
        </div>
      </Panel>

      <Panel>
        <div className="flex items-center gap-2">
          <MonitorSmartphone className="h-5 w-5 text-muted-foreground" />
          <h3 className="text-base font-semibold text-foreground">最近登录设备</h3>
        </div>
        <div className="mt-5 divide-y rounded-lg border">
          {data.security.recentDevices.map((device) => (
            <div key={`${device.device}-${device.time}`} className="grid gap-2 px-4 py-4 text-sm lg:grid-cols-[1fr_8rem_11rem_7rem] lg:items-center">
              <span className="font-medium text-foreground">{device.device}</span>
              <span className="text-muted-foreground">{device.location}</span>
              <span className="text-muted-foreground">{device.time}</span>
              <StatusBadge status={device.status} />
            </div>
          ))}
        </div>
      </Panel>

      <Panel>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-base font-semibold text-foreground">API Key 管理</h3>
            <p className="mt-1 text-sm text-muted-foreground">仅展示脱敏 key，生成与删除操作均为 mock。</p>
          </div>
          <button className="primary-button px-4" type="button">
            <KeyRound className="h-4 w-4" />
            生成 API Key
          </button>
        </div>
        <div className="mt-5 grid gap-3">
          {data.security.apiKeys.map((apiKey) => (
            <div key={apiKey.name} className="rounded-lg border bg-background p-4">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <p className="text-sm font-semibold text-foreground">{apiKey.name}</p>
                  <p className="mt-2 font-mono text-sm text-muted-foreground">{apiKey.maskedKey}</p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    创建于 {apiKey.createdAt} · 最近使用 {apiKey.lastUsed}
                  </p>
                </div>
                <button className="danger-button" type="button">
                  <Trash2 className="h-4 w-4" />
                  删除 API Key
                </button>
              </div>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}

function TextField({
  label,
  value,
  onChange,
  icon,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  icon: React.ReactElement;
}) {
  return (
    <label className="grid gap-2">
      <span className="text-sm font-medium text-muted-foreground">{label}</span>
      <span className="relative">
        {icon ? (
          <span className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground [&>svg]:h-4 [&>svg]:w-4">
            {icon}
          </span>
        ) : null}
        <input className="input pl-9" onChange={(event) => onChange(event.target.value)} value={value} />
      </span>
    </label>
  );
}

function SelectField({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}) {
  return (
    <label className="grid gap-2">
      <span className="text-sm font-medium text-muted-foreground">{label}</span>
      <select className="input" onChange={(event) => onChange(event.target.value)} value={value}>
        {options.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
    </label>
  );
}

function SegmentedField({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <p className="text-sm font-medium text-muted-foreground">{label}</p>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        {options.map((option) => (
          <button
            key={option}
            className={cn(
              "h-10 rounded-md border px-4 text-sm font-medium transition-colors",
              value === option
                ? "border-primary bg-primary text-primary-foreground"
                : "bg-white text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
            onClick={() => onChange(option)}
            type="button"
          >
            {option}
          </button>
        ))}
      </div>
    </div>
  );
}

function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      className="flex items-center justify-between gap-4 rounded-lg border bg-background p-4 text-left transition-colors hover:border-slate-300"
      onClick={() => onChange(!checked)}
      type="button"
    >
      <span>
        <span className="block text-sm font-semibold text-foreground">{label}</span>
        <span className="mt-1 block text-sm leading-6 text-muted-foreground">{description}</span>
      </span>
      <span className={cn("flex h-6 w-11 shrink-0 items-center rounded-full p-1 transition-colors", checked ? "bg-primary" : "bg-muted-foreground/30")}>
        <span className={cn("h-4 w-4 rounded-full bg-white transition-transform", checked && "translate-x-5")} />
      </span>
    </button>
  );
}

function SecurityCard({
  label,
  value,
  action,
  icon,
}: {
  label: string;
  value: string;
  action: string;
  icon: React.ReactElement;
}) {
  return (
    <div className="rounded-lg border bg-background p-5">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-md bg-white text-muted-foreground">
            {icon}
          </div>
          <div>
            <p className="text-sm font-medium text-muted-foreground">{label}</p>
            <p className="mt-1 text-lg font-semibold text-foreground">{value}</p>
          </div>
        </div>
        <button className="action-button" type="button">
          {action}
        </button>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const isStrong = status === "在线" || status === "当前设备" || status === "已设置";
  const isWarning = status === "待激活" || status === "未开启";

  return (
    <span
      className={cn(
        "inline-flex w-fit rounded-md px-2 py-1 text-xs font-medium",
        isStrong && "bg-emerald-50 text-emerald-700",
        isWarning && "bg-amber-50 text-amber-700",
        !isStrong && !isWarning && "bg-muted text-muted-foreground",
      )}
    >
      {status}
    </span>
  );
}

function Panel({ children }: { children: React.ReactNode }) {
  return <section className="rounded-lg border bg-white p-5 shadow-sm lg:p-6">{children}</section>;
}
