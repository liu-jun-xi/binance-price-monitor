#!/usr/bin/env bash
# 币安价格监控 · Ubuntu / 宝塔 一键安装
# 用法:
#   curl -fsSL https://raw.githubusercontent.com/liu-jun-xi/binance-price-monitor/main/deploy/baota/install.sh | bash
# 或上传 zip 后:
#   bash deploy/baota/install.sh /path/to/binance-price-monitor.zip

set -euo pipefail

APP_NAME="binance-price-monitor"
APP_DIR="${APP_DIR:-/www/wwwroot/${APP_NAME}}"
APP_PORT="${APP_PORT:-16357}"
REPO_URL="${REPO_URL:-https://github.com/liu-jun-xi/binance-price-monitor.git}"
ZIP_PATH="${1:-}"

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

log() { echo -e "${GREEN}[+]${NC} $*"; }
warn() { echo -e "${YELLOW}[!]${NC} $*"; }
err() { echo -e "${RED}[x]${NC} $*"; exit 1; }

need_root() {
  if [[ "${EUID}" -ne 0 ]]; then
    err "请使用 root 运行（宝塔终端默认是 root），或: sudo bash $0"
  fi
}

install_node() {
  if command -v node >/dev/null 2>&1; then
    local major
    major="$(node -v | sed 's/v//' | cut -d. -f1)"
    if [[ "${major}" -ge 18 ]]; then
      log "已检测到 Node.js $(node -v)"
      return
    fi
    warn "Node.js 版本过低，将安装 Node 20"
  fi

  log "安装 Node.js 20 ..."
  if command -v apt-get >/dev/null 2>&1; then
    curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
    apt-get install -y nodejs
  else
    err "当前系统无 apt，请先手动安装 Node.js 18+"
  fi
}

install_pm2() {
  if ! command -v pm2 >/dev/null 2>&1; then
    log "安装 PM2 ..."
    npm install -g pm2
  else
    log "已检测到 PM2 $(pm2 -v)"
  fi
}

fetch_app() {
  mkdir -p "$(dirname "${APP_DIR}")"
  if [[ -n "${ZIP_PATH}" ]]; then
    [[ -f "${ZIP_PATH}" ]] || err "找不到 zip: ${ZIP_PATH}"
    log "从 zip 解压到 ${APP_DIR}"
    rm -rf "${APP_DIR}"
    mkdir -p "${APP_DIR}"
    if command -v unzip >/dev/null 2>&1; then
      unzip -q "${ZIP_PATH}" -d "${APP_DIR}"
    else
      apt-get install -y unzip
      unzip -q "${ZIP_PATH}" -d "${APP_DIR}"
    fi
    # 若 zip 内还有一层目录则上移
    if [[ ! -f "${APP_DIR}/package.json" ]]; then
      local inner
      inner="$(find "${APP_DIR}" -maxdepth 2 -name package.json | head -n1)"
      [[ -n "${inner}" ]] || err "zip 内未找到 package.json"
      local inner_dir
      inner_dir="$(dirname "${inner}")"
      shopt -s dotglob
      mv "${inner_dir}"/* "${APP_DIR}/"
      shopt -u dotglob
    fi
  elif [[ -d "${APP_DIR}/.git" ]]; then
    log "更新已有仓库 ${APP_DIR}"
    git -C "${APP_DIR}" fetch --all
    git -C "${APP_DIR}" reset --hard origin/main || git -C "${APP_DIR}" pull --ff-only
  else
    log "克隆仓库到 ${APP_DIR}"
    rm -rf "${APP_DIR}"
    git clone --depth 1 "${REPO_URL}" "${APP_DIR}"
  fi
}

setup_env() {
  cd "${APP_DIR}"
  if [[ ! -f .env.local ]]; then
    log "生成 .env.local"
    local secret
    secret="$(openssl rand -hex 24 2>/dev/null || head -c 48 /dev/urandom | xxd -p)"
    cat > .env.local <<EOF
AUTH_SECRET=${secret}
# 若服务器在国内且无法直连币安，填写代理:
# HTTPS_PROXY=http://127.0.0.1:7890
# HTTP_PROXY=http://127.0.0.1:7890
PORT=${APP_PORT}
EOF
  else
    log "保留已有 .env.local"
  fi
  mkdir -p data
}

ensure_swap() {
  local mem_kb
  mem_kb="$(awk '/MemTotal/ {print $2}' /proc/meminfo)"
  # 内存小于 2G 时自动加 2G swap，避免 npm/next 把机器打挂
  if [[ "${mem_kb}" -lt 2000000 ]]; then
    if ! swapon --show | grep -q .; then
      log "内存较小 (${mem_kb}KB)，创建 2G swap ..."
      fallocate -l 2G /swapfile 2>/dev/null || dd if=/dev/zero of=/swapfile bs=1M count=2048
      chmod 600 /swapfile
      mkswap /swapfile
      swapon /swapfile
      grep -q '/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
    else
      log "已存在 swap，跳过"
    fi
  fi
}

strip_cloudflare_deps() {
  # 宝塔/Node 部署不需要 wrangler / OpenNext（体积大、易撑爆小内存 VPS）
  log "移除 Cloudflare 专用依赖（仅服务器安装）..."
  node <<'NODE'
const fs = require('fs');
const p = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const drop = ['wrangler', '@opennextjs/cloudflare', '@eslint/eslintrc', 'eslint', 'eslint-config-next'];
for (const key of ['dependencies', 'devDependencies']) {
  if (!p[key]) continue;
  for (const name of drop) delete p[key][name];
}
fs.writeFileSync('package.json', JSON.stringify(p, null, 2) + '\n');
NODE
}

build_and_start() {
  cd "${APP_DIR}"
  ensure_swap
  strip_cloudflare_deps

  export NODE_OPTIONS="${NODE_OPTIONS:---max-old-space-size=768}"
  export npm_config_audit=false
  export npm_config_fund=false
  export npm_config_update_notifier=false

  log "安装依赖（单次，轻量）..."
  # 只需构建所需包；不要二次全量 npm install
  npm install --no-audit --no-fund --no-update-notifier

  log "构建生产包 ..."
  npm run build

  log "使用 PM2 启动 ..."
  cp -f deploy/baota/ecosystem.config.cjs ./ecosystem.config.cjs
  sed -i "s/16357/${APP_PORT}/g" ecosystem.config.cjs || true

  pm2 delete "${APP_NAME}" >/dev/null 2>&1 || true
  PORT="${APP_PORT}" pm2 start ecosystem.config.cjs
  pm2 save
  pm2 startup systemd -u root --hp /root >/dev/null 2>&1 || true

  log "部署完成"
  echo
  echo "--------------------------------------------"
  echo "  目录: ${APP_DIR}"
  echo "  端口: ${APP_PORT}"
  echo "  本地: http://127.0.0.1:${APP_PORT}"
  echo "  默认用户: admin"
  echo "  默认密码: 123456  （请登录后立即修改）"
  echo "--------------------------------------------"
  echo
  warn "宝塔面板请添加网站/反向代理，把域名反代到 http://127.0.0.1:${APP_PORT}"
  warn "参考配置: ${APP_DIR}/deploy/baota/nginx.conf.example"
}

main() {
  need_root
  install_node
  install_pm2
  fetch_app
  setup_env
  build_and_start
}

main "$@"
