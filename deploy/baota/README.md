# 宝塔 / Ubuntu 部署

## 方式一：一键命令（推荐，服务器能访问 GitHub）

以 root 在宝塔「终端」执行：

```bash
curl -fsSL https://raw.githubusercontent.com/liu-jun-xi/binance-price-monitor/main/deploy/baota/install.sh | bash
```

自定义目录 / 端口：

```bash
APP_DIR=/www/wwwroot/binance-monitor APP_PORT=16357 \
  bash -c 'curl -fsSL https://raw.githubusercontent.com/liu-jun-xi/binance-price-monitor/main/deploy/baota/install.sh | bash'
```

## 方式二：上传 zip 离线安装

1. 把 `binance-price-monitor-baota.zip` 上传到服务器，例如 `/root/`
2. 执行：

```bash
cd /root
unzip -o binance-price-monitor-baota.zip -d /tmp/bpm
bash /tmp/bpm/deploy/baota/install.sh /root/binance-price-monitor-baota.zip
```

或解压后在项目根目录：

```bash
bash deploy/baota/install.sh
```

（若当前目录已是项目，脚本也会 `git clone` 到 `/www/wwwroot/binance-price-monitor`；纯 zip 请把 zip 路径作为参数。）

## 宝塔面板后续

1. **软件商店**确认已有 Nginx（或用脚本装的 Node + PM2 即可）
2. **网站 → 添加站点** → 设置 → **反向代理** → 目标 `http://127.0.0.1:16357`
3. 可参考 `nginx.conf.example`
4. 申请 SSL 证书

## 常用命令

```bash
pm2 status
pm2 logs binance-price-monitor
pm2 restart binance-price-monitor
cd /www/wwwroot/binance-price-monitor && git pull && npm install && npm run build && pm2 restart binance-price-monitor
```

## 说明

- 默认登录账号见仓库根 README（登录页故意不展示）
- 国内机器若连不上币安，在 `.env.local` 配置 `HTTPS_PROXY`
- 数据文件：`/www/wwwroot/binance-price-monitor/data/store.json`
