#!/usr/bin/env bash
# 纯离线/本地 zip 安装（不访问 GitHub / 不装 Cloudflare 工具）
# 用法（在项目根目录）:
#   bash deploy/baota/install-local.sh
# 或:
#   APP_PORT=16357 bash deploy/baota/install-local.sh

set -euo pipefail

APP_NAME="binance-price-monitor"
APP_PORT="${APP_PORT:-16357}"
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "${ROOT}"

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'
log() { echo -e "${GREEN}[+]${NC} $*"; }
warn() { echo -e "${YELLOW}[!]${NC} $*"; }
err() { echo -e "${RED}[x]${NC} $*"; exit 1; }

[[ "${EUID}" -eq 0 ]] || err "请用 root 运行"

# 使用精简 package（无 wrangler / OpenNext）
if [[ -f deploy/baota/package.baota.json ]]; then
  log "使用宝塔精简 package.json（不含 Cloudflare 依赖）"
  cp -f deploy/baota/package.baota.json package.json
  rm -f package-lock.json
fi

# 小内存加 swap
mem_kb="$(awk '/MemTotal/ {print $2}' /proc/meminfo)"
if [[ "${mem_kb}" -lt 2000000 ]] && ! swapon --show | grep -q .; then
  log "创建 2G swap，防止 npm/next 卡死..."
  fallocate -l 2G /swapfile 2>/dev/null || dd if=/dev/zero of=/swapfile bs=1M count=2048 status=none
  chmod 600 /swapfile
  mkswap /swapfile >/dev/null
  swapon /swapfile
  grep -q '/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

if ! command -v node >/dev/null 2>&1 || [[ "$(node -v | sed 's/v//;s/\..*//')" -lt 18 ]]; then
  log "安装 Node.js 20..."
  curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
  apt-get install -y nodejs
fi
command -v pm2 >/dev/null 2>&1 || npm install -g pm2

if [[ ! -f .env.local ]]; then
  secret="$(openssl rand -hex 24 2>/dev/null || head -c 48 /dev/urandom | xxd -p)"
  cat > .env.local <<EOF
AUTH_SECRET=${secret}
PORT=${APP_PORT}
EOF
  log "已生成 .env.local"
fi
mkdir -p data

export NODE_OPTIONS="${NODE_OPTIONS:---max-old-space-size=768}"
export npm_config_audit=false
export npm_config_fund=false

log "安装依赖（精简版，约需几分钟，请耐心等待）..."
npm install --no-audit --no-fund --no-update-notifier

log "构建..."
npm run build

cp -f deploy/baota/ecosystem.config.cjs ./ecosystem.config.cjs
sed -i "s/16357/${APP_PORT}/g" ecosystem.config.cjs || true

pm2 delete "${APP_NAME}" >/dev/null 2>&1 || true
PORT="${APP_PORT}" pm2 start ecosystem.config.cjs
pm2 save
pm2 startup systemd -u root --hp /root >/dev/null 2>&1 || true

log "完成"
echo "访问: http://127.0.0.1:${APP_PORT}"
echo "宝塔反代 -> http://127.0.0.1:${APP_PORT}"
echo "默认账号 admin / 123456 （登录后请修改）"
