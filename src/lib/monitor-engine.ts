import { HttpsProxyAgent } from "https-proxy-agent";
import WebSocket from "ws";
import { streamUrl } from "./binance";
import { binanceConfig } from "./config";
import {
  addAlertLog,
  listMonitors,
  markTriggered,
} from "./db";
import { notifyAll } from "./notify";
import { PriceBuffer } from "./price-buffer";
import type { LivePrice, MarketType, MonitorRule, PriceTick } from "./types";

type TickHandler = (tick: PriceTick) => void;

export type WsStatus = "idle" | "connecting" | "connected" | "error";

interface CombinedStreamMsg {
  stream?: string;
  data?: {
    e: string;
    s: string;
    p?: string;
    b?: string;
    a?: string;
    T?: number;
    E?: number;
  };
}

class MonitorEngine {
  private started = false;
  private spotWs: WebSocket | null = null;
  private futuresWs: WebSocket | null = null;
  private reconnectTimers = new Map<MarketType, NodeJS.Timeout>();
  private buffers = new Map<string, PriceBuffer>();
  private live = new Map<string, LivePrice>();
  private rules: MonitorRule[] = [];
  private refreshTimer: NodeJS.Timeout | null = null;
  private listeners = new Set<TickHandler>();
  private subscribedKey = "";
  private status: Record<MarketType, WsStatus> = {
    spot: "idle",
    futures: "idle",
  };
  private lastError = "";

  start() {
    if (this.started) return;
    this.started = true;
    this.reloadRules();
    this.refreshTimer = setInterval(() => this.reloadRules(), 5000);
    console.log("[monitor] engine started");
  }

  stop() {
    this.started = false;
    if (this.refreshTimer) clearInterval(this.refreshTimer);
    this.closeWs("spot");
    this.closeWs("futures");
    for (const t of this.reconnectTimers.values()) clearTimeout(t);
    this.reconnectTimers.clear();
  }

  onTick(handler: TickHandler) {
    this.listeners.add(handler);
    return () => this.listeners.delete(handler);
  }

  getLivePrices(): LivePrice[] {
    return Array.from(this.live.values()).sort((a, b) =>
      a.symbol.localeCompare(b.symbol)
    );
  }

  getLivePrice(symbol: string, market: MarketType): LivePrice | undefined {
    return this.live.get(this.key(symbol, market));
  }

  getStatus() {
    return {
      started: this.started,
      status: { ...this.status },
      lastError: this.lastError,
      proxy: Boolean(binanceConfig.proxyUrl),
      subscribed: this.subscribedKey
        ? this.subscribedKey.split("|").filter(Boolean)
        : [],
    };
  }

  reloadRules() {
    this.rules = listMonitors().filter((r) => r.enabled);
    const needed = new Set(
      this.rules.map((r) => `${r.market}:${r.symbol.toUpperCase()}`)
    );
    // Also keep buffers for any currently live symbols that still have rules
    const nextKey = Array.from(needed).sort().join("|");
    if (nextKey === this.subscribedKey) return;
    this.subscribedKey = nextKey;

    const spot = this.rules
      .filter((r) => r.market === "spot")
      .map((r) => r.symbol.toUpperCase());
    const futures = this.rules
      .filter((r) => r.market === "futures")
      .map((r) => r.symbol.toUpperCase());

    this.connect("spot", [...new Set(spot)]);
    this.connect("futures", [...new Set(futures)]);
  }

  private key(symbol: string, market: MarketType) {
    return `${market}:${symbol.toUpperCase()}`;
  }

  private bufferFor(symbol: string, market: MarketType) {
    const k = this.key(symbol, market);
    let buf = this.buffers.get(k);
    if (!buf) {
      buf = new PriceBuffer(600);
      this.buffers.set(k, buf);
    }
    return buf;
  }

  private closeWs(market: MarketType) {
    const ws = market === "spot" ? this.spotWs : this.futuresWs;
    if (ws) {
      try {
        ws.removeAllListeners();
        ws.close();
      } catch {
        /* ignore */
      }
    }
    if (market === "spot") this.spotWs = null;
    else this.futuresWs = null;
  }

  private connect(market: MarketType, symbols: string[]) {
    this.closeWs(market);
    const timer = this.reconnectTimers.get(market);
    if (timer) clearTimeout(timer);

    if (symbols.length === 0) {
      this.status[market] = "idle";
      return;
    }

    // Drop stale ticks so a bad print cannot linger across reconnects
    for (const sym of symbols) {
      const k = this.key(sym, market);
      this.buffers.get(k)?.clear();
      this.live.delete(k);
    }

    const url = streamUrl(market, symbols);
    this.status[market] = "connecting";
    console.log(`[monitor] connecting ${market}: ${url}`);

    const wsOptions: WebSocket.ClientOptions = {
      handshakeTimeout: 15000,
      perMessageDeflate: false,
    };
    if (binanceConfig.proxyUrl) {
      wsOptions.agent = new HttpsProxyAgent(binanceConfig.proxyUrl);
    }
    const ws = new WebSocket(url, wsOptions);
    if (market === "spot") this.spotWs = ws;
    else this.futuresWs = ws;

    ws.on("open", () => {
      this.status[market] = "connected";
      this.lastError = "";
      console.log(`[monitor] ${market} ws connected (${symbols.length} symbols)`);
    });

    ws.on("message", (raw) => {
      try {
        const text = typeof raw === "string" ? raw : raw.toString();
        const msg = JSON.parse(text) as CombinedStreamMsg;
        const data = msg.data ?? (msg as unknown as CombinedStreamMsg["data"]);
        if (!data?.s) return;
        const price = extractPrice(data);
        if (price == null) return;
        const eventTime =
          typeof data.E === "number" && data.E > 0
            ? data.E
            : typeof data.T === "number" && data.T > 0
              ? data.T
              : Date.now();
        this.handleTick({
          symbol: data.s,
          market,
          price,
          time: eventTime,
        });
      } catch (err) {
        console.error("[monitor] parse error", err);
      }
    });

    ws.on("close", () => {
      this.status[market] = "error";
      console.warn(`[monitor] ${market} ws closed, reconnecting...`);
      this.scheduleReconnect(market, symbols);
    });

    ws.on("error", (err) => {
      this.status[market] = "error";
      this.lastError = err.message;
      console.error(`[monitor] ${market} ws error`, err.message);
      ws.close();
    });
  }

  private scheduleReconnect(market: MarketType, symbols: string[]) {
    if (!this.started) return;
    const existing = this.reconnectTimers.get(market);
    if (existing) clearTimeout(existing);
    const t = setTimeout(() => this.connect(market, symbols), 3000);
    this.reconnectTimers.set(market, t);
  }

  private handleTick(tick: PriceTick) {
    if (!Number.isFinite(tick.price) || tick.price <= 0) return;

    const k = this.key(tick.symbol, tick.market);
    this.live.set(k, {
      symbol: tick.symbol,
      market: tick.market,
      price: tick.price,
      updatedAt: tick.time,
    });
    this.bufferFor(tick.symbol, tick.market).push(tick.price, tick.time);
    for (const listener of this.listeners) listener(tick);

    const related = this.rules.filter(
      (r) =>
        r.enabled &&
        r.market === tick.market &&
        r.symbol.toUpperCase() === tick.symbol.toUpperCase()
    );
    for (const rule of related) {
      this.evaluate(rule, tick);
    }
  }

  private inCooldown(rule: MonitorRule, now: number) {
    if (!rule.lastTriggeredAt) return false;
    return now - rule.lastTriggeredAt < rule.cooldownSeconds * 1000;
  }

  private fire(
    rule: MonitorRule,
    message: string,
    now: number,
    extra?: { disable?: boolean }
  ) {
    if (extra?.disable) {
      markTriggered(rule.id, now, { enabled: false });
      rule.enabled = false;
    } else {
      markTriggered(rule.id, now);
    }
    rule.lastTriggeredAt = now;
    console.log("[alert]", message);
    // 推送不阻塞后续行情处理，降低告警链路延迟
    void notifyAll(message).then((notifyOk) => {
      addAlertLog({
        monitorId: rule.id,
        symbol: rule.symbol,
        market: rule.market,
        alertType: rule.alertType,
        message,
        createdAt: now,
        notifyOk,
      });
    });
  }

  private evaluate(rule: MonitorRule, tick: PriceTick) {
    const now = tick.time;
    if (this.inCooldown(rule, now)) return;
    const ts = fmtAlertTime(Date.now());

    if (rule.alertType === "price") {
      if (rule.targetPrice == null || !rule.priceDirection) return;
      const hit =
        rule.priceDirection === "above"
          ? tick.price >= rule.targetPrice
          : tick.price <= rule.targetPrice;
      if (!hit) return;
      const notifyMode = rule.priceNotifyMode ?? "once";
      const dir = rule.priceDirection === "above" ? "上涨触及" : "下跌触及";
      const marketLabel = rule.market === "spot" ? "现货" : "永续";
      const onceHint = notifyMode === "once" ? "（仅推送一次，规则已自动暂停）" : "";
      const message = `【价格预警】${rule.symbol}（${marketLabel}）当前价格 ${fmt(
        tick.price
      )}，已${dir}设定价 ${fmt(rule.targetPrice)}${onceHint}${
        rule.note ? `｜备注：${rule.note}` : ""
      }｜时间：${ts}`;
      this.fire(rule, message, now, {
        disable: notifyMode === "once",
      });
      return;
    }

    // velocity / spike — use window high/low, not earliest→latest
    const windowSeconds = rule.windowSeconds ?? 0;
    if (windowSeconds <= 0) return;
    if (!Number.isFinite(tick.price) || tick.price <= 0) return;

    const buf = this.bufferFor(tick.symbol, tick.market);
    const range = buf.rangeInWindow(windowSeconds, now);
    if (!range) return;
    if (range.high.price <= 0 || range.low.price <= 0) return;

    const dir = rule.velocityDirection ?? "both";
    const candidates: Array<{
      move: "上涨" | "下跌";
      from: number;
      to: number;
      fromTime: number;
    }> = [];

    if (dir === "down" || dir === "both") {
      // 窗口最高价 → 当前价
      if (tick.price < range.high.price) {
        candidates.push({
          move: "下跌",
          from: range.high.price,
          to: tick.price,
          fromTime: range.high.time,
        });
      }
    }
    if (dir === "up" || dir === "both") {
      // 窗口最低价 → 当前价
      if (tick.price > range.low.price) {
        candidates.push({
          move: "上涨",
          from: range.low.price,
          to: tick.price,
          fromTime: range.low.time,
        });
      }
    }

    const mode = rule.velocityMode ?? "percent";
    let best: (typeof candidates)[number] | null = null;
    let bestPct = 0;
    let bestAbs = 0;

    for (const c of candidates) {
      if (!(c.from > 0) || !(c.to > 0)) continue;
      const absChange = Math.abs(c.to - c.from);
      const pctChange = (absChange / c.from) * 100;
      // Guard: collapse to ~0 (e.g. 59195 → 0) is bad WS data, not a real pin
      if (c.to / c.from <= 0.05) continue;

      let ok = false;
      if (mode === "percent") {
        if (rule.changePercent == null) continue;
        ok = pctChange >= rule.changePercent;
      } else {
        if (rule.changeAbsolute == null) continue;
        ok = absChange >= rule.changeAbsolute;
      }
      if (!ok) continue;
      if (!best || pctChange > bestPct) {
        best = c;
        bestPct = pctChange;
        bestAbs = absChange;
      }
    }

    if (!best) return;

    const elapsedSec = Math.max(
      1,
      Math.round((now - best.fromTime) / 1000)
    );
    const marketLabel = rule.market === "spot" ? "现货" : "永续";
    const detail =
      mode === "percent" ? `${bestPct.toFixed(2)}%` : fmt(bestAbs);
    const message = `【插针预警】${rule.symbol}（${marketLabel}）价格在 ${elapsedSec} 秒内从 ${fmt(
      best.from
    )} ${best.move}到 ${fmt(best.to)}（变动 ${detail}）${
      rule.note ? `｜备注：${rule.note}` : ""
    }｜时间：${ts}`;
    this.fire(rule, message, now);
  }
}

function extractPrice(data: {
  e: string;
  p?: string;
  b?: string;
  a?: string;
}): number | null {
  if (data.e === "bookTicker") {
    const bid = Number(data.b);
    const ask = Number(data.a);
    if (!(bid > 0) || !(ask > 0)) return null;
    const mid = (bid + ask) / 2;
    return Number.isFinite(mid) && mid > 0 ? mid : null;
  }
  if (data.e === "trade" || data.e === "aggTrade") {
    return parsePositivePrice(data.p);
  }
  return null;
}

function parsePositivePrice(raw: unknown): number | null {
  if (raw == null || raw === "") return null;
  const price = typeof raw === "number" ? raw : Number(String(raw).trim());
  if (!Number.isFinite(price) || price <= 0) return null;
  return price;
}

function fmt(n: number) {
  if (n >= 1000) return n.toLocaleString("en-US", { maximumFractionDigits: 2 });
  if (n >= 1) return n.toLocaleString("en-US", { maximumFractionDigits: 4 });
  return n.toLocaleString("en-US", { maximumFractionDigits: 8 });
}

function fmtAlertTime(ts: number) {
  const d = new Date(ts);
  const pad = (n: number, w = 2) => String(n).padStart(w, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${pad(d.getMilliseconds(), 3)}`;
}

/** Bump when engine logic changes so Next.js HMR does not keep a stale singleton. */
const ENGINE_VERSION = 4;
const globalKey = `__binance_monitor_engine_v${ENGINE_VERSION}__`;

export function getMonitorEngine(): MonitorEngine {
  const g = globalThis as typeof globalThis & {
    [key: string]: MonitorEngine | undefined;
  };
  const existing = g[globalKey];
  if (!existing) {
    // Stop older engine versions left behind by hot reload
    for (const key of Object.keys(g)) {
      if (key.startsWith("__binance_monitor_engine") && key !== globalKey) {
        try {
          g[key]?.stop();
        } catch {
          /* ignore */
        }
        delete g[key];
      }
    }
    g[globalKey] = new MonitorEngine();
  }
  return g[globalKey]!;
}
