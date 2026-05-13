# 部署说明

## 目标环境

- Vercel: Next.js 应用和 Vercel Cron
- Supabase: PostgreSQL 数据库
- Prisma: 数据库 schema 和迁移

## Vercel 环境变量

必填：

- `DATABASE_URL`: Supabase pooler 连接串，应用运行使用
- `DIRECT_URL`: Supabase direct connection，Prisma migration 使用
- `ADMIN_PASSWORD`: 后台登录密码
- `CRON_SECRET`: 保护 `/api/cron/crawl`
- `NEXT_PUBLIC_SITE_URL`: 生产站点地址，例如 `https://example.com`

可选：

- `GEMINI_API_KEY`: Gemini API key；为空时走 rule-based fallback
- `GEMINI_MODEL`: 默认 `gemini-2.0-flash`
- `CRAWL_MAX_ITEMS_PER_SOURCE`: 每个来源单次抓取数量，默认 `3`
- `ENABLED_FEED_SOURCES`: 只启用指定来源 id，逗号分隔
- `DISABLED_FEED_SOURCES`: 禁用指定来源 id，逗号分隔

## Supabase 注意事项

- 免费版适合 MVP，但需要关注连接数和项目暂停策略。
- 应用运行优先使用 pooler 连接串作为 `DATABASE_URL`。
- Prisma migration 使用 `DIRECT_URL`。
- 不要把 Supabase 密码提交到代码仓库。
- 首次上线前执行：

```powershell
npx.cmd prisma migrate deploy
npm.cmd run db:seed
```

## Vercel Cron

[vercel.json](../vercel.json) 已配置：

```json
{
  "crons": [
    {
      "path": "/api/cron/crawl",
      "schedule": "0 0,12 * * *"
    }
  ]
}
```

Vercel Cron 使用 UTC 时间。该配置对应北京时间每天 08:00 和 20:00。

Vercel 项目中配置 `CRON_SECRET` 后，Cron 请求会带上授权信息；接口也支持 `Authorization: Bearer <CRON_SECRET>`。

## 上线前检查清单

- `npm.cmd run typecheck` 通过
- `npm.cmd run build` 通过
- `npx.cmd prisma migrate deploy` 已在生产数据库执行
- `npm.cmd run db:seed` 已在生产数据库执行
- `/` 可访问
- `/articles` 可访问
- `/sitemap.xml` 可访问
- `/robots.txt` 可访问
- `/admin/login` 可访问且后台受保护
- `/api/cron/crawl` 无 secret 返回 401
- `/api/cron/crawl` 正确 secret 可触发抓取
- 前台只展示 `PUBLISHED` 且未软删除文章
- `NEXT_PUBLIC_SITE_URL` 已设置为正式域名

## 不在本阶段范围内

- 评论
- 收藏
- 用户系统
- 支付
- 推荐系统
- 站点 RSS 输出
