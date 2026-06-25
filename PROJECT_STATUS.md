# 抖货AI 项目状态

## 1. 当前版本

- 项目版本：抖货AI v0.1.0-beta
- 当前已完成到：第62步
- 最近一步：按钮体系精修
- 当前定位：可本地自用和小范围内测的 AI 带货内容 SaaS MVP

## 2. 技术栈

- 前端：Next.js 14、TypeScript、Tailwind CSS、shadcn/ui 风格组件、Zustand、React Query、Axios
- 后端：FastAPI、SQLAlchemy、PostgreSQL、Redis、Celery
- AI：DeepSeek、OpenAI、mock provider，DeepSeek 优先
- 支付：mock 支付、微信支付 Native 预留/接入 MVP
- 部署：Docker Compose、本地 compose、生产 compose

## 3. 已完成模块

- 登录注册
- 邀请码注册开关
- JWT 鉴权
- 多用户历史隔离
- 基础限流
- AI 额度系统
- 套餐/订单
- mock 支付闭环
- 微信支付 Native MVP
- AI中枢
- 选品中心
- 内容工厂
- AI仿写
- 爆款拆解
- 搭配助手
- AI提示词
- 素材库
- 批量任务
- 数据看板
- 自测反馈
- 使用指南
- 设置
- Dark SaaS UI
- 统一按钮体系

## 4. 关键命令

本地启动：

```bash
docker compose --env-file deepseek1.env up -d --build
```

本地停止：

```bash
docker compose down
```

查看状态：

```bash
docker compose ps
```

生产启动：

```bash
docker compose -f docker-compose.prod.yml --env-file prod.env up -d --build
```

## 5. 当前环境注意

- 本地使用 `deepseek1.env`。
- 邀请码默认：`TEST2026` / `DOUHUOAI`。
- 新用户默认获得 10 次免费 AI 额度。
- 当前默认面向小范围内测，不建议开放公开注册。
- 前端 token 仍存放在 `localStorage`，适合本地和小范围试用；正式上线建议改为 HttpOnly Cookie。
- 真实微信支付需要完整商户配置、证书、API v3 key，以及公网 HTTPS 回调地址。
- `ENV=production` 时必须配置安全的 `JWT_SECRET`，不能使用默认开发值。

## 6. 当前不支持

- 不接真实抖音官方数据。
- 图片识别默认未开启，视觉能力目前是预留架构。
- 不支持文件上传/OSS。
- 不支持发票、退款、财务后台。
- 不支持团队协作和复杂权限。
- 不支持微信查单。

## 7. 下一步建议

- 做一轮人工 UI 截图验收，重点检查深色主题、按钮体系、核心 AI 页面结果区。
- 开始小范围内测，使用邀请码控制注册。
- 根据真实用户反馈继续优化 prompt 和内容质量。
- 或按 `docs/DEPLOY_CN.md` 部署到国内云服务器。
