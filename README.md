# 币安价格监控

盯盘网站：币安 **现货 / U 本位永续** 价格与插针监控，触发后推送 **企业微信 / 飞书**。

[![Deploy to Cloudflare Workers](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/liu-jun-xi/binance-price-monitor)

## 功能

- 现货 / U 本位永续监控
- **价格监控**：触及设定价推送（仅一次 / 持续）
- **插针监控**（秒级，需 Node/宝塔）：N 秒内涨跌达到 X% 或绝对价差
- 登录鉴权（可改用户名密码）
- 告警带时间戳；页面 SSE 低延迟行情

> 登录页不展示初始账号。首次部署后请用安装说明中的默认账号登录，并立即在「账号」里修改。

---

## 一、Ubuntu / 宝塔一键部署（推荐，完整实时监控）

### 在线一键（服务器能访问 GitHub）

宝塔终端 / SSH（root）：

```bash
curl -fsSL https://raw.githubusercontent.com/liu-jun-xi/binance-price-monitor/main/deploy/baota/install.sh | bash
```

### 离线 zip

1. 下载桌面打包文件 `binance-price-monitor-baota.zip`（或 Releases 里的同名包）
2. 上传到服务器后执行：

```bash
bash deploy/baota/install.sh /root/binance-price-monitor-baota.zip
```

详细说明见 [`deploy/baota/README.md`](deploy/baota/README.md)。

安装后把域名 **反向代理** 到 `http://127.0.0.1:16357`。

---

## 二、Cloudflare 一键部署

点击上方 **Deploy to Cloudflare Workers** 按钮，用已登录的 GitHub + Cloudflare 账号授权即可。

也可在 [Cloudflare Dashboard](https://dash.cloudflare.com/) → **Workers & Pages** → **Create** → **Connect to Git** → 选择本仓库。

**构建设置务必填（否则默认 `npm ci` 容易失败）：**

| 项 | 值 |
| --- | --- |
| Install command | `npm install` |
| Build command | `npx opennextjs-cloudflare build` |
| Deploy command | `npx wrangler deploy` |
| Root directory | `/` |
| Node.js version | `20` |

部署后在 Workers **Settings → Variables** 添加：

- `AUTH_SECRET`：随机长字符串  
- `CRON_SECRET`：随机字符串（保护 `/api/cron/tick`）

`wrangler.jsonc` 已配置每分钟 Cron。Cloudflare **无法常驻出站 WebSocket**，因此：

- ✅ 价格触及监控可用（约每分钟检查）
- ⚠️ 秒级插针请用 **宝塔 / VPS Node 版**

可选：把 `deploy/github-workflows/*.yml` 拷到 `.github/workflows/`（需 GitHub token 具备 `workflow` 权限）做自动部署。

---

## 本地开发

```bash
npm install
cp .env.example .env.local
npm run dev
```

国内需代理时在 `.env.local` 写：

```bash
HTTPS_PROXY=http://127.0.0.1:7897
```

---

## 常用脚本

```bash
npm run dev          # 本地开发（WebSocket 实时）
npm run build && npm start
npm run pack:baota   # 打宝塔 zip 到桌面
npm run cf:build     # OpenNext 构建
npm run cf:deploy    # 构建并部署到 Cloudflare
```
