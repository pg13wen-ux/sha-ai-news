# 抖货AI

## 抖货AI v0.1 内测版

当前版本是面向小范围试用的 `0.1.0-beta`。它已经具备从注册、登录、额度、AI 生成、素材沉淀到 mock 支付的完整 MVP 闭环，适合用于本地自测和邀请朋友内测。

已完成能力：

- 邀请码注册
- 登录鉴权
- DeepSeek AI
- AI中枢
- 选品中心
- 内容工厂
- AI仿写
- 爆款拆解
- 搭配助手
- AI提示词
- 素材库
- 批量任务
- 会员中心 / mock支付 / 微信支付预留
- 自测反馈
- 使用指南

## 本地一键启动

开发环境：

```bash
docker compose --env-file deepseek1.env up --build
```

生产环境：

```bash
docker compose -f docker-compose.prod.yml --env-file prod.env up -d --build
```

启动后访问：

- Web: http://localhost:3000
- API health: http://localhost:8000/health

## 内测账号流程

1. 在环境变量中配置邀请码：

```env
REGISTRATION_MODE=invite_only
INVITE_CODES=TEST2026,DOUHUOAI
```

2. 打开 `/register`，输入邮箱、密码和内测邀请码完成注册。
3. 登录后默认获得 `trial` 套餐和 10 次免费 AI 额度。
4. 到 AI中枢、选品中心、内容工厂、AI仿写、爆款拆解、搭配助手或 AI提示词页面生成内容。
5. 额度用完后进入会员中心购买 mock 套餐，完成模拟支付后额度会增加。

## 当前不支持

- 不接真实抖音数据
- 图片识别默认未开启
- 微信支付需要真实商户配置后才能收款
- 未做发票、退款、财务后台
- 未做团队协作、团队素材共享和复杂权限

## 推荐内测流程

1. 先看“使用指南”，了解产品边界和推荐玩法。
2. 去“AI中枢”，用一句话规划今天的带货任务。
3. 去“选品中心”，生成选品建议或分析竞品描述。
4. 用“内容工厂”“AI仿写”“爆款拆解”“搭配助手”“AI提示词”生成内容。
5. 把可用结果保存到“素材库”。
6. 用“批量任务”一次生成多条内容。
7. 试用中发现问题，到“自测反馈”记录评分和建议。

抖货AI 是面向抖音图文带货与短视频带货达人的 AI SaaS 产品。

当前版本为单用户本地试用 MVP，用于验证抖音图文带货、短视频带货、AI 仿写、爆款拆解和服饰搭配的完整链路。核心 AI 页面已接入 FastAPI、DeepSeek/OpenAI/mock provider、PostgreSQL 本地历史记录；暂不接真实支付、不做登录鉴权。

## 当前已完成页面

- `/dashboard`：工作台
- `/products`：选品中心
- `/content-factory`：内容工厂
- `/viral-analysis`：爆款拆解
- `/rewrite`：AI仿写
- `/outfit-assistant`：搭配助手
- `/assets`：素材库
- `/batch-tasks`：批量任务
- `/billing`：会员中心
- `/settings`：设置

## 技术栈

- Frontend: Next.js 14, TypeScript, TailwindCSS, shadcn/ui 基础配置, Zustand, React Query, Axios
- Backend: FastAPI, SQLAlchemy, PostgreSQL, Redis, Celery
- Infra: Docker, Docker Compose, pnpm, `.env`

## 项目结构

```text
.
├─ apps/
│  ├─ web/                 # Next.js frontend
│  └─ api/                 # FastAPI backend
├─ docs/                   # Product and engineering docs
├─ infra/                  # Infra notes and future deployment files
├─ docker-compose.yml
├─ pnpm-workspace.yaml
├─ package.json
└─ .env.example
```

## 本地启动

可选：创建本地环境变量文件覆盖默认值。

```bash
cp .env.example .env
```

默认端口：

- API: `8000`
- Web: `3000`

只启动前端：

```bash
corepack pnpm --filter @douhuo-ai/web dev
```

只启动后端：

```bash
corepack pnpm dev:api
```

启动全部服务：

```bash
docker compose up
```

默认地址：

- Frontend: http://localhost:3000
- Backend health check: http://localhost:8000/health
- PostgreSQL: localhost:5432
- Redis: localhost:6379

## 生产 Docker 启动

生产环境使用独立 compose 文件，不挂载本地源码目录，Web 使用 `next start`，服务默认 `restart: unless-stopped`。

```bash
cp .env.example prod.env
# 编辑 prod.env，至少配置 ENV=production、FRONTEND_ORIGIN、NEXT_PUBLIC_API_BASE_URL、JWT_SECRET、DATABASE_URL、REDIS_URL、AI_PROVIDER、DEEPSEEK_API_KEY
docker compose -f docker-compose.prod.yml --env-file prod.env up -d --build
```

生产部署细节见：

- `docs/DEPLOY_CN.md`

## 本地试用指南

### 1. 配置环境变量

默认可以直接用 mock provider 启动：

```bash
docker compose up --build
```

如果要使用 DeepSeek，把真实 Key 放到本地环境文件中。项目根目录可以使用已有的 `deepseek1.env`，也可以复制 `.env.example` 为 `.env`：

```env
AI_PROVIDER=deepseek
JWT_SECRET=请改成本地随机字符串，开发可用 .env.example 默认值
DEEPSEEK_API_KEY=你的 DeepSeek API Key
DEEPSEEK_BASE_URL=https://api.deepseek.com
DEEPSEEK_MODEL=deepseek-chat
```

使用 `deepseek1.env` 启动：

```bash
docker compose --env-file deepseek1.env up --build
```

如果使用 `.env`，Docker Compose 会自动读取：

```bash
docker compose up --build
```

API Key 只在后端容器中读取，前端不会接收或展示 Key。

### 2. 访问本地页面

启动后访问：

- Web: http://localhost:3000
- API health: http://localhost:8000/health

建议依次试用四个真实 AI 页面：

- http://localhost:3000/content-factory
- http://localhost:3000/rewrite
- http://localhost:3000/viral-analysis
- http://localhost:3000/outfit-assistant

点击生成按钮后，右侧历史列表会刷新；刷新浏览器页面后，历史仍会从 PostgreSQL 读取。

### 3. 验证历史记录

四个生成接口成功返回后都会写入 PostgreSQL，`fallback_mock` 也会保存：

- `POST /api/content/generate`
- `POST /api/rewrite/generate`
- `POST /api/viral-analysis/analyze`
- `POST /api/outfit/generate`

对应历史接口默认返回最近 20 条，按 `created_at desc` 排序：

- `GET /api/content/history`
- `GET /api/rewrite/history`
- `GET /api/viral-analysis/history`
- `GET /api/outfit/history`

PowerShell 快速检查：

```powershell
Invoke-RestMethod http://localhost:8000/api/content/history
Invoke-RestMethod http://localhost:8000/api/rewrite/history
Invoke-RestMethod http://localhost:8000/api/viral-analysis/history
Invoke-RestMethod http://localhost:8000/api/outfit/history
```

### 4. 常见问题

端口占用：

- Web 默认使用 `3000`
- API 默认使用 `8000`
- PostgreSQL 默认使用 `5432`
- Redis 默认使用 `6379`

如果端口已被占用，先停止占用端口的本地服务，或调整 `docker-compose.yml` 中的端口映射。

PostgreSQL 未启动：

- `api` 依赖 `postgres` healthcheck，正常情况下会等待 PostgreSQL healthy 后启动。
- 如果历史接口返回空数组，先检查 `docker compose ps` 和 `docker compose logs api postgres`。
- 本地数据库连接默认是 `postgresql+psycopg://douhuo:douhuo_password@postgres:5432/douhuo_ai`。

DeepSeek fallback：

- 如果 `AI_PROVIDER=deepseek` 但缺少 `DEEPSEEK_API_KEY`，接口会返回 `mode=fallback_mock`。
- 如果 DeepSeek 超时、限流、返回非法 JSON 或服务不可用，也会 fallback 到 mock，保证页面可继续试用。
- 前端只显示“当前为备用生成结果”，不会暴露 Key 或内部错误。

登录与测试账号：

- 首次试用先访问 http://localhost:3000/register 注册账号。
- 注册成功后会自动进入 `/dashboard`。
- 已有账号访问 http://localhost:3000/login 登录。
- 主应用页面和 AI 接口都需要登录；未登录会跳转 `/login` 或返回 `401`。
- 顶部会显示当前用户和 `已用额度 / 总额度`。
- 当前 token 存在 `localStorage`，只适合本地和小范围试用。
- 正式上线建议改为 HttpOnly Cookie，并配合 CSRF 防护。
- 生产环境 `ENV=production` 时必须配置非默认 `JWT_SECRET`，否则后端会拒绝启动。
- `FRONTEND_ORIGIN` 用于限制 CORS 来源，生产环境要改成真实前端域名。

重置本地数据库：

Docker Compose 使用命名 volume 保存 PostgreSQL 数据。需要清空本地试用数据时：

```bash
docker compose down -v
docker compose --env-file deepseek1.env up --build
```

如果使用 `.env` 或 mock 模式：

```bash
docker compose down -v
docker compose up --build
```

### 端口被占用

如果 `8000` 被占用，可以把 API 临时切到 `8001`：

```bash
python -m uvicorn app.main:app --app-dir apps/api --reload --host 0.0.0.0 --port 8001
```

同时把前端 API 地址指向 `8001`。PowerShell：

```powershell
$env:NEXT_PUBLIC_API_BASE_URL="http://localhost:8001"
corepack pnpm --filter @douhuo-ai/web dev
```

cmd：

```bat
set NEXT_PUBLIC_API_BASE_URL=http://localhost:8001&& corepack pnpm --filter @douhuo-ai/web dev
```

如果 `3000` 被占用，可以把 Web 临时切到 `3001`：

```bash
corepack pnpm --dir apps/web exec next dev --hostname 0.0.0.0 --port 3001
```

如果同时切换 API 和 Web：

```powershell
$env:NEXT_PUBLIC_API_BASE_URL="http://localhost:8001"
corepack pnpm --dir apps/web exec next dev --hostname 0.0.0.0 --port 3001
```

`.env.example` 中保留 `API_PORT=8000`、`WEB_PORT=3000` 作为默认端口说明；当前本地命令以显式 `--port` 为准。docker-compose 默认映射仍为 `3000:3000` 和 `8000:8000`。

## 测试与构建

前端测试：

```bash
corepack pnpm --filter @douhuo-ai/web test
```

前端 lint：

```bash
corepack pnpm --filter @douhuo-ai/web lint
```

前端构建：

```bash
corepack pnpm --filter @douhuo-ai/web build
```

后端健康检查应返回：

```json
{
  "status": "ok",
  "service": "douhuo-ai-api"
}
```

后端内容生成接口 mock 验证：

```bash
curl -X POST http://localhost:8000/api/content/generate \
  -H "Content-Type: application/json" \
  -d '{
    "productName": "女装高腰阔腿裤",
    "category": "女装",
    "sellingPoints": "高腰显腿长，垂感好，通勤日常都能穿",
    "targetAudience": "小个子女生、通勤上班族",
    "contentType": "article",
    "template": "痛点种草",
    "tone": "种草",
    "ctaStrength": "中",
    "count": 3
  }'
```

后端测试：

```bash
python -m pytest apps/api/tests
```

联调检查脚本：

```bash
corepack pnpm check:dev
```

该脚本会使用 `NEXT_PUBLIC_API_BASE_URL`，未配置时默认 `http://localhost:8000`，依次检查：

- 后端 `/health`
- 后端 `/api/content/generate`
- 前端 build

## AI 生成配置

默认使用 mock AI：

```env
AI_PROVIDER=mock
JWT_SECRET=请改成本地随机字符串
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000
```

启用 OpenAI provider 前，先复制 `.env.example` 到本地 `.env`，只在 `.env` 中填写真实 Key：

```env
AI_PROVIDER=openai
OPENAI_API_KEY=你的服务端 OpenAI API Key，不要提交到 Git
OPENAI_MODEL=gpt-4.1-mini
```

启用 DeepSeek provider：

```env
AI_PROVIDER=deepseek
DEEPSEEK_API_KEY=你的服务端 DeepSeek API Key，不要提交到 Git
DEEPSEEK_BASE_URL=https://api.deepseek.com
DEEPSEEK_MODEL=deepseek-chat
```

切回 mock 模式：

```env
AI_PROVIDER=mock
OPENAI_API_KEY=
DEEPSEEK_API_KEY=
```

安全注意事项：

- `OPENAI_API_KEY` 和 `DEEPSEEK_API_KEY` 只在后端读取，不会暴露给前端。
- 不要把真实 Key 写进代码、README、测试、截图或 issue。
- `.env`、`.env.local`、`.env.*.local` 已被 `.gitignore` 忽略；提交前仍建议检查 `git diff`。
- 后端不会主动打印 OpenAI Key、完整请求体、手机号或邮箱等敏感内容。
- 若 `AI_PROVIDER=openai` 但未配置 `OPENAI_API_KEY`，系统会自动 fallback 到 mock 模式，保证内容工厂页面仍可用。
- 若 `AI_PROVIDER=deepseek` 但未配置 `DEEPSEEK_API_KEY`，系统会自动 fallback 到 mock 模式，适合低成本验证前先检查链路。

常见 OpenAI 错误：

- `401/403`：配置错误或 Key 无权限，接口返回 `fallback_mock`，`usage.fallbackReason=openai_config_error`。
- `429`：额度不足或触发限流，接口返回 `fallback_mock`，`usage.fallbackReason=openai_rate_limited`。
- 超时：接口返回 `fallback_mock`，`usage.fallbackReason=openai_timeout`。
- `5xx`：OpenAI 服务暂不可用，接口返回 `fallback_mock`，`usage.fallbackReason=openai_service_unavailable`。

常见 DeepSeek 错误：

- 缺少 Key：接口返回 `fallback_mock`，`usage.fallbackReason=missing_deepseek_api_key`。
- `429`：额度不足或触发限流，接口返回 `fallback_mock`，`usage.fallbackReason=deepseek_rate_limited`。
- 超时：接口返回 `fallback_mock`，`usage.fallbackReason=deepseek_timeout`。
- 非法 JSON：接口返回 `fallback_mock`，`usage.fallbackReason=deepseek_invalid_json`。
- `5xx`：DeepSeek 服务暂不可用，接口返回 `fallback_mock`，`usage.fallbackReason=deepseek_service_unavailable`。

## 项目状态说明

- 当前为单用户本地试用 MVP，适合验证核心 AI 生成链路与页面体验。
- `/content-factory`、`/rewrite`、`/viral-analysis`、`/outfit-assistant` 已接入后端真实 AI provider 和 PostgreSQL 历史记录。
- `/assets`、`/batch-tasks`、`/billing`、`/settings` 等非核心 AI 页面仍以本地 mock 数据为主。
- 暂不接真实支付、不接真实抖音 API、不做登录、多用户、权限或团队隔离。
- AI provider 通过环境变量选择：`mock`、`openai`、`deepseek`。MVP 本地试用建议优先使用 `deepseek` 或 `mock`。

## 邀请码注册

小范围内测默认使用邀请码注册，避免公开注册被刷 trial 额度。

```env
REGISTRATION_MODE=invite_only
INVITE_CODES=TEST2026,DOUHUOAI
```

- `REGISTRATION_MODE=invite_only`：注册时必须填写“内测邀请码”，且邀请码必须在 `INVITE_CODES` 中。
- `REGISTRATION_MODE=open`：开启公开注册，不需要邀请码。
- `INVITE_CODES` 使用英文逗号分隔。给朋友发邀请码时，直接发其中任意一个字符串即可，例如 `TEST2026`。

修改配置后重新启动服务：

```bash
docker compose --env-file deepseek1.env up --build -d
```
