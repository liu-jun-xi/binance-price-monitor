import { NextRequest, NextResponse } from "next/server";
import { listMonitors, markTriggered, addAlertLog, getSettings } from "@/lib/db";
import { fetchPrice } from "@/lib/binance";
import { notifyAll } from "@/lib/notify";
import type { MonitorRule } from "@/lib/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Cloudflare Cron / 外部定时器每分钟调用。
 * 保护: Authorization: Bearer $CRON_SECRET 或 ?secret=
 * Node/宝塔环境可不使用（WebSocket 引擎已实时监控）。
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET || "";
  const auth = req.headers.get("authorization") || "";
  const q = req.nextUrl.searchParams.get("secret") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : q;

  // 未配置 secret 时仅允许本机；配置后必须匹配
  if (secret) {
    if (token !== secret) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }
  } else if (process.env.DEPLOY_TARGET === "cloudflare") {
    return NextResponse.json(
      { error: "请配置 CRON_SECRET" },
      { status: 401 }
    );
  }

  const rules = listMonitors().filter((r) => r.enabled);
  const results: Array<{ id: string; ok: boolean; msg?: string }> = [];

  for (const rule of rules) {
    try {
      const price = await fetchPrice(rule.symbol, rule.market);
      const fired = await evaluateRule(rule, price);
      results.push({ id: rule.id, ok: true, msg: fired || undefined });
    } catch (err) {
      results.push({
        id: rule.id,
        ok: false,
        msg: err instanceof Error ? err.message : "error",
      });
    }
  }

  return NextResponse.json({
    checked: rules.length,
    at: new Date().toISOString(),
    results,
    settingsHint: getSettings().notifyChannels,
  });
}

async function evaluateRule(
  rule: MonitorRule,
  price: number
): Promise<string | null> {
  const now = Date.now();
  if (
    rule.lastTriggeredAt &&
    now - rule.lastTriggeredAt < rule.cooldownSeconds * 1000
  ) {
    return null;
  }

  const ts = formatTs(now);

  if (rule.alertType === "price") {
    if (rule.targetPrice == null || !rule.priceDirection) return null;
    const hit =
      rule.priceDirection === "above"
        ? price >= rule.targetPrice
        : price <= rule.targetPrice;
    if (!hit) return null;
    const dir = rule.priceDirection === "above" ? "上涨触及" : "下跌触及";
    const marketLabel = rule.market === "spot" ? "现货" : "永续";
    const notifyMode = rule.priceNotifyMode ?? "once";
    const onceHint =
      notifyMode === "once" ? "（仅推送一次，规则已自动暂停）" : "";
    const message = `【价格预警】${rule.symbol}（${marketLabel}）当前价格 ${price}，已${dir}设定价 ${rule.targetPrice}${onceHint}${
      rule.note ? `｜备注：${rule.note}` : ""
    }｜时间：${ts}`;
    markTriggered(
      rule.id,
      now,
      notifyMode === "once" ? { enabled: false } : undefined
    );
    const notifyOk = await notifyAll(message);
    addAlertLog({
      monitorId: rule.id,
      symbol: rule.symbol,
      market: rule.market,
      alertType: rule.alertType,
      message,
      createdAt: now,
      notifyOk,
    });
    return message;
  }

  // Cloudflare 分钟级 Cron 下，插针改为「相对上次记录价」的变动
  // （秒级插针请用宝塔/Node WebSocket 版）
  return null;
}

function formatTs(ts: number) {
  const d = new Date(ts);
  const pad = (n: number, w = 2) => String(n).padStart(w, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${pad(d.getMilliseconds(), 3)}`;
}
