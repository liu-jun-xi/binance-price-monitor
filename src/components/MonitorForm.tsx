"use client";

import { useEffect, useState } from "react";
import type { MarketType, MonitorRule, PriceNotifyMode } from "@/lib/types";

interface Props {
  onCreated: (monitor: MonitorRule) => void;
}

export function MonitorForm({ onCreated }: Props) {
  const [market, setMarket] = useState<MarketType>("futures");
  const [alertType, setAlertType] = useState<"price" | "velocity">("price");
  const [symbol, setSymbol] = useState("BTCUSDT");
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [targetPrice, setTargetPrice] = useState("");
  const [priceDirection, setPriceDirection] = useState<"above" | "below">("below");
  const [priceNotifyMode, setPriceNotifyMode] =
    useState<PriceNotifyMode>("once");
  const [windowSeconds, setWindowSeconds] = useState("5");
  const [velocityMode, setVelocityMode] = useState<"percent" | "absolute">("percent");
  const [changePercent, setChangePercent] = useState("1");
  const [changeAbsolute, setChangeAbsolute] = useState("100");
  const [velocityDirection, setVelocityDirection] = useState<"up" | "down" | "both">(
    "down"
  );
  const [cooldownSeconds, setCooldownSeconds] = useState("60");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const q = symbol.trim();
    if (q.length < 1) {
      setSuggestions([]);
      return;
    }
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/symbols?market=${market}&q=${encodeURIComponent(q)}`,
          { signal: ctrl.signal }
        );
        const data = await res.json();
        setSuggestions(data.symbols ?? []);
      } catch {
        /* ignore abort */
      }
    }, 250);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [symbol, market]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const payload: Record<string, unknown> = {
        symbol: symbol.trim().toUpperCase(),
        market,
        alertType,
        enabled: true,
        cooldownSeconds: Number(cooldownSeconds) || 60,
        note: note.trim() || undefined,
      };
      if (alertType === "price") {
        payload.targetPrice = Number(targetPrice);
        payload.priceDirection = priceDirection;
        payload.priceNotifyMode = priceNotifyMode;
      } else {
        payload.windowSeconds = Number(windowSeconds);
        payload.velocityMode = velocityMode;
        payload.velocityDirection = velocityDirection;
        if (velocityMode === "percent") {
          payload.changePercent = Number(changePercent);
        } else {
          payload.changeAbsolute = Number(changeAbsolute);
        }
      }
      const res = await fetch("/api/monitors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(
          typeof data.error === "string" ? data.error : "创建失败，请检查参数"
        );
        return;
      }
      onCreated(data.monitor);
      setNote("");
    } catch {
      setError("网络错误");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="panel p-5 space-y-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">添加监控</h2>
          <p className="text-sm text-[var(--muted)] mt-1">
            支持现货 / U 本位永续，价格触及或秒级插针触发推送
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <label className="space-y-1.5 text-sm">
          <span className="text-[var(--muted)]">市场</span>
          <select
            className="field"
            value={market}
            onChange={(e) => setMarket(e.target.value as MarketType)}
          >
            <option value="futures">永续合约</option>
            <option value="spot">现货</option>
          </select>
        </label>

        <label className="space-y-1.5 text-sm relative">
          <span className="text-[var(--muted)]">交易对</span>
          <input
            className="field font-mono"
            value={symbol}
            onChange={(e) => setSymbol(e.target.value.toUpperCase())}
            placeholder="BTCUSDT"
            list="symbol-suggestions"
            required
          />
          <datalist id="symbol-suggestions">
            {suggestions.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </label>

        <label className="space-y-1.5 text-sm">
          <span className="text-[var(--muted)]">监控类型</span>
          <select
            className="field"
            value={alertType}
            onChange={(e) =>
              setAlertType(e.target.value as "price" | "velocity")
            }
          >
            <option value="price">价格监控</option>
            <option value="velocity">涨跌速度 / 插针</option>
          </select>
        </label>

        <label className="space-y-1.5 text-sm">
          <span className="text-[var(--muted)]">冷却时间（秒）</span>
          <input
            className="field"
            type="number"
            min={0}
            value={cooldownSeconds}
            onChange={(e) => setCooldownSeconds(e.target.value)}
          />
        </label>
      </div>

      {alertType === "price" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <label className="space-y-1.5 text-sm">
            <span className="text-[var(--muted)]">触发方向</span>
            <select
              className="field"
              value={priceDirection}
              onChange={(e) =>
                setPriceDirection(e.target.value as "above" | "below")
              }
            >
              <option value="above">价格 ≥ 目标价（上涨触及）</option>
              <option value="below">价格 ≤ 目标价（下跌触及）</option>
            </select>
          </label>
          <label className="space-y-1.5 text-sm">
            <span className="text-[var(--muted)]">目标价格</span>
            <input
              className="field font-mono"
              type="number"
              step="any"
              value={targetPrice}
              onChange={(e) => setTargetPrice(e.target.value)}
              placeholder="例如 95000"
              required
            />
          </label>
          <label className="space-y-1.5 text-sm md:col-span-2">
            <span className="text-[var(--muted)]">推送逻辑</span>
            <select
              className="field"
              value={priceNotifyMode}
              onChange={(e) =>
                setPriceNotifyMode(e.target.value as PriceNotifyMode)
              }
            >
              <option value="once">仅推送一次（触发后自动暂停，可手动再启用）</option>
              <option value="repeat">持续推送（价格仍满足条件时，按冷却时间重复）</option>
            </select>
          </label>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <label className="space-y-1.5 text-sm">
            <span className="text-[var(--muted)]">时间窗口（秒）</span>
            <input
              className="field"
              type="number"
              min={1}
              value={windowSeconds}
              onChange={(e) => setWindowSeconds(e.target.value)}
              required
            />
          </label>
          <label className="space-y-1.5 text-sm">
            <span className="text-[var(--muted)]">方向</span>
            <select
              className="field"
              value={velocityDirection}
              onChange={(e) =>
                setVelocityDirection(e.target.value as "up" | "down" | "both")
              }
            >
              <option value="down">下跌</option>
              <option value="up">上涨</option>
              <option value="both">上涨或下跌</option>
            </select>
          </label>
          <label className="space-y-1.5 text-sm">
            <span className="text-[var(--muted)]">判定方式</span>
            <select
              className="field"
              value={velocityMode}
              onChange={(e) =>
                setVelocityMode(e.target.value as "percent" | "absolute")
              }
            >
              <option value="percent">百分比（%）</option>
              <option value="absolute">绝对价差</option>
            </select>
          </label>
          {velocityMode === "percent" ? (
            <label className="space-y-1.5 text-sm">
              <span className="text-[var(--muted)]">变动幅度（%）</span>
              <input
                className="field"
                type="number"
                step="any"
                min={0}
                value={changePercent}
                onChange={(e) => setChangePercent(e.target.value)}
                placeholder="例如 1 表示 1%"
                required
              />
            </label>
          ) : (
            <label className="space-y-1.5 text-sm">
              <span className="text-[var(--muted)]">绝对变动（报价货币）</span>
              <input
                className="field font-mono"
                type="number"
                step="any"
                min={0}
                value={changeAbsolute}
                onChange={(e) => setChangeAbsolute(e.target.value)}
                placeholder="例如 100"
                required
              />
            </label>
          )}
        </div>
      )}

      <label className="space-y-1.5 text-sm block">
        <span className="text-[var(--muted)]">备注（可选）</span>
        <input
          className="field"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="例如：止损线 / 开仓参考"
          maxLength={200}
        />
      </label>

      {error ? (
        <p className="text-sm text-[var(--down)]">{error}</p>
      ) : null}

      <button className="btn btn-primary" type="submit" disabled={loading}>
        {loading ? "添加中…" : "添加监控规则"}
      </button>
    </form>
  );
}
