import type { MonitorRule } from "./types";

export function formatPrice(n: number | undefined | null) {
  if (n == null || Number.isNaN(n)) return "—";
  if (n >= 1000) return n.toLocaleString("en-US", { maximumFractionDigits: 2 });
  if (n >= 1) return n.toLocaleString("en-US", { maximumFractionDigits: 4 });
  return n.toLocaleString("en-US", { maximumFractionDigits: 8 });
}

export function formatTime(ts?: number | null) {
  if (!ts) return "—";
  return new Date(ts).toLocaleString("zh-CN", { hour12: false });
}

export function describeRule(rule: MonitorRule) {
  if (rule.alertType === "price") {
    const dir = rule.priceDirection === "above" ? "≥" : "≤";
    const mode =
      (rule.priceNotifyMode ?? "once") === "once" ? "仅一次" : "持续推送";
    return `价格 ${dir} ${formatPrice(rule.targetPrice)} · ${mode}`;
  }
  const dir =
    rule.velocityDirection === "up"
      ? "上涨"
      : rule.velocityDirection === "down"
        ? "下跌"
        : "涨跌";
  if (rule.velocityMode === "absolute") {
    return `${rule.windowSeconds}s 内${dir} ≥ ${formatPrice(rule.changeAbsolute)}`;
  }
  return `${rule.windowSeconds}s 内${dir} ≥ ${rule.changePercent}%`;
}
