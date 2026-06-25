# 国内云服务器生产部署准备文档

本文档用于把抖货 AI MVP 部署到国内云服务器，适合内测和小规模上线前准备。本文只整理部署步骤和注意事项，不涉及业务功能改造。

## 1. 推荐服务器配置

### 内测环境

- CPU：2 核
- 内存：4 GB
- 磁盘：40 GB 及以上，建议云盘开启快照
- 系统：Ubuntu 22.04 LTS
- 适用：少量内测用户、功能验证、微信支付联调

### 小规模上线

- CPU：4 核
- 内存：8 GB
- 磁盘：80 GB 及以上，建议独立数据盘或定期快照
- 系统：Ubuntu 22.04 LTS
- 适用：小范围收费测试、较稳定的 DeepSeek 调用、支付闭环验证

## 2. 服务器安装

以下命令以 Ubuntu 22.04 LTS 为例。

### 更新系统

```bash
sudo apt update
sudo apt upgrade -y
```

### 安装 Git

```bash
sudo apt install -y git
```

### 安装 Docker

```bash
curl -fsSL https://get.docker.com | sudo bash
sudo systemctl enable docker
sudo systemctl start docker
```

把当前用户加入 docker 组，重新登录后生效：

```bash
sudo usermod -aG docker $USER
```

### 安装 Docker Compose

Docker 新版本通常自带 Compose v2，可检查：

```bash
docker compose version
```

如果没有，请按云服务器系统环境安装 Docker Compose v2 插件。

### 防火墙开放端口

如果使用 UFW：

```bash
sudo ufw allow 22/tcp
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
```

如果临时直连服务调试，也可以短期开启：

```bash
sudo ufw allow 3000/tcp
sudo ufw allow 8000/tcp
```

生产建议只开放 80/443，由 Nginx 反向代理到容器内部端口。
`docker-compose.prod.yml` 默认把 Web/API 绑定到 `127.0.0.1:3000` 和 `127.0.0.1:8000`，避免直接暴露公网。

## 3. 环境变量说明

生产环境建议新建 `prod.env`，不要提交到 Git。

最小示例：

```env
ENV=production
APP_ENV=production

FRONTEND_ORIGIN=https://your-domain.com
NEXT_PUBLIC_API_BASE_URL=https://your-domain.com

JWT_SECRET=replace-with-a-long-random-secret

AI_PROVIDER=deepseek
DEEPSEEK_API_KEY=replace-with-your-deepseek-key
DEEPSEEK_BASE_URL=https://api.deepseek.com
DEEPSEEK_MODEL=deepseek-chat

PAYMENT_PROVIDER=mock

POSTGRES_DB=douhuo_ai
POSTGRES_USER=douhuo
POSTGRES_PASSWORD=replace-with-strong-db-password
DATABASE_URL=postgresql+psycopg://douhuo:replace-with-strong-db-password@postgres:5432/douhuo_ai

REDIS_URL=redis://redis:6379/0
CELERY_BROKER_URL=redis://redis:6379/1
CELERY_RESULT_BACKEND=redis://redis:6379/2

REGISTRATION_MODE=invite_only
INVITE_CODES=TEST2026,DOUHUOAI
```

### 必须配置项

- `ENV=production`：生产环境标识。
- `FRONTEND_ORIGIN`：前端访问域名，用于 CORS 收口。
- `NEXT_PUBLIC_API_BASE_URL`：前端调用 API 的公网地址。
- `JWT_SECRET`：JWT 签名密钥，生产必须换成强随机值。
- `AI_PROVIDER=deepseek`：生产建议使用 DeepSeek。
- `DEEPSEEK_API_KEY`：DeepSeek API Key。
- `PAYMENT_PROVIDER=mock/wechat`：支付模式，生产收费测试应使用 `wechat`。
- `DATABASE_URL`：API 连接 PostgreSQL 的地址。
- `REDIS_URL`：API 连接 Redis 的地址。

### 微信支付变量

启用真实微信支付时：

```env
PAYMENT_PROVIDER=wechat
WECHAT_MCH_ID=
WECHAT_APP_ID=
WECHAT_API_V3_KEY=
WECHAT_MCH_CERT_SERIAL_NO=
WECHAT_PRIVATE_KEY_PATH=/run/secrets/wechat_apiclient_key.pem
WECHAT_NOTIFY_URL=https://your-domain.com/api/payments/wechat/notify
WECHAT_PLATFORM_PUBLIC_KEY_PATH=/run/secrets/wechat_platform_public_key.pem
```

生产请使用 `docker-compose.prod.yml`。该文件会通过 `env_file: prod.env` 和显式 `environment` 把 `PAYMENT_PROVIDER`、`WECHAT_*`、DeepSeek、数据库、Redis 等配置透传到 `api` 和 `worker` 容器。

## 4. 启动命令

把项目拉到服务器后：

```bash
git clone <your-repo-url>
cd <your-project-dir>
```

创建生产环境变量文件：

```bash
cp .env.example prod.env
nano prod.env
```

启动：

```bash
docker compose -f docker-compose.prod.yml --env-file prod.env up -d --build
```

查看服务状态：

```bash
docker compose -f docker-compose.prod.yml --env-file prod.env ps
```

健康检查：

```bash
curl http://127.0.0.1:8000/health
```

如果使用 Nginx 反代，外部访问应通过域名，例如：

```bash
https://your-domain.com
```

## 5. 域名和 HTTPS

生产必须使用 HTTPS，尤其是微信支付回调 `notify_url`。

### Nginx 反向代理方案

安装 Nginx：

```bash
sudo apt install -y nginx
```

示例配置：

```nginx
server {
    listen 80;
    server_name your-domain.com;

    location /api/ {
        proxy_pass http://127.0.0.1:8000/api/;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location /health {
        proxy_pass http://127.0.0.1:8000/health;
        proxy_set_header Host $host;
    }

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

启用配置后：

```bash
sudo nginx -t
sudo systemctl reload nginx
```

### Let's Encrypt 证书

```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d your-domain.com
```

检查自动续期：

```bash
sudo certbot renew --dry-run
```

### 宝塔面板方案

如果使用宝塔面板：

- 新建站点并绑定域名。
- 开启 SSL，可使用 Let's Encrypt。
- 反向代理 `/` 到 `http://127.0.0.1:3000`。
- 反向代理 `/api/` 到 `http://127.0.0.1:8000/api/`。
- 反向代理 `/health` 到 `http://127.0.0.1:8000/health`。

## 6. 微信支付注意事项

- `WECHAT_NOTIFY_URL` 必须是公网 HTTPS 地址。
- 微信商户平台里的回调地址要与 `WECHAT_NOTIFY_URL` 一致。
- 商户私钥文件路径必须是容器内可访问路径，例如 `/run/secrets/wechat_apiclient_key.pem`。
- `WECHAT_API_V3_KEY` 必须与商户平台 API v3 密钥一致。
- 平台证书/公钥用于回调验签，必须配置 `WECHAT_PLATFORM_PUBLIC_KEY_PATH`。
- 回调处理已做幂等保护，重复通知不会重复增加额度。
- 真实生产收费不要使用 `PAYMENT_PROVIDER=mock`。

证书文件建议放在服务器安全目录，并通过 Docker volume 或 secrets 挂载到容器内。不要把商户私钥、平台证书、公钥文件提交到 Git。

## 7. 数据备份

当前 PostgreSQL 使用 Docker volume `postgres_data`。建议每日备份。

### 备份命令

```bash
mkdir -p backups
docker compose -f docker-compose.prod.yml --env-file prod.env exec -T postgres pg_dump -U douhuo -d douhuo_ai > backups/douhuo_ai_$(date +%F_%H%M%S).sql
```

如果用户名或数据库名不同，请按 `prod.env` 调整。

### 恢复命令

先停止业务写入，确认目标库可以被覆盖，再执行：

```bash
cat backups/douhuo_ai_YYYY-MM-DD_HHMMSS.sql | docker compose -f docker-compose.prod.yml --env-file prod.env exec -T postgres psql -U douhuo -d douhuo_ai
```

### 建议

- 每日自动备份。
- 备份文件异地保存。
- 定期演练恢复流程。
- 云服务器开启磁盘快照。

## 8. 日志查看

查看 API 日志：

```bash
docker compose -f docker-compose.prod.yml --env-file prod.env logs -f api
```

查看 Web 日志：

```bash
docker compose -f docker-compose.prod.yml --env-file prod.env logs -f web
```

查看 PostgreSQL：

```bash
docker compose -f docker-compose.prod.yml --env-file prod.env logs -f postgres
```

查看 Redis：

```bash
docker compose -f docker-compose.prod.yml --env-file prod.env logs -f redis
```

查看 worker：

```bash
docker compose -f docker-compose.prod.yml --env-file prod.env logs -f worker
```

查看最近 200 行：

```bash
docker compose -f docker-compose.prod.yml --env-file prod.env logs --tail=200 api
```

## 9. 常见问题

### 端口占用

检查端口：

```bash
sudo lsof -i :80
sudo lsof -i :443
sudo lsof -i :3000
sudo lsof -i :8000
```

生产建议由 Nginx 占用 80/443，Docker 服务只在本机端口运行。

### DeepSeek fallback

如果页面显示备用生成结果：

- 检查 `AI_PROVIDER=deepseek`。
- 检查 `DEEPSEEK_API_KEY` 是否配置。
- 查看 `docker compose -f docker-compose.prod.yml --env-file prod.env logs -f api`。
- 确认服务器可以访问 DeepSeek API。

### 微信回调不到

排查顺序：

- `WECHAT_NOTIFY_URL` 是否公网 HTTPS。
- 域名证书是否有效。
- Nginx 是否正确代理 `/api/payments/wechat/notify`。
- 防火墙是否开放 443。
- API 日志是否收到回调。
- 微信平台配置是否使用同一个商户号和 AppID。

### CORS 错误

- 确认 `FRONTEND_ORIGIN=https://your-domain.com`。
- 不要带多余路径，例如不要写成 `https://your-domain.com/xxx`。
- 确认前端实际访问域名与 `FRONTEND_ORIGIN` 完全一致。

### JWT_SECRET 错误

生产环境 `ENV=production` 时，`JWT_SECRET` 不能缺失，也不能使用默认开发值。

生成随机密钥：

```bash
openssl rand -hex 32
```

### Docker 拉镜像慢

国内服务器可能拉镜像较慢：

- 使用云厂商镜像加速。
- 在低峰期重新执行 build。
- 确认服务器 DNS 正常。
- 必要时提前在本地构建镜像并推送到私有镜像仓库。

## 10. 安全提醒

- 不要提交 `prod.env`。
- `JWT_SECRET` 必须使用强随机值。
- DeepSeek Key 不要暴露到前端。
- 微信商户私钥、API v3 key、平台证书/公钥不要暴露。
- 生产收费环境不要使用 `PAYMENT_PROVIDER=mock`。
- 限制服务器 SSH 登录来源，优先使用密钥登录。
- PostgreSQL 和 Redis 不建议直接暴露公网。
- 定期更新系统和 Docker 镜像。

## 上线前检查清单

- `docker compose -f docker-compose.prod.yml --env-file prod.env up -d --build` 可以启动。
- `docker compose -f docker-compose.prod.yml --env-file prod.env ps` 所有服务正常。
- `curl http://127.0.0.1:8000/health` 返回健康状态。
- 域名 HTTPS 可访问。
- 注册、登录、AI 生成、历史记录正常。
- DeepSeek 真实生成可用。
- 微信 Native 下单返回二维码。
- 微信支付回调能更新订单和额度。
- PostgreSQL 备份命令跑通。
