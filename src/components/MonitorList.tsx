"use client";

import { describeRule, formatPrice, formatTime } from "@/lib/format";
import type { LivePrice, MonitorRule } from "@/lib/types";

interface Props {
  monitors: MonitorRule[];
  prices: LivePrice[];
  onChange: (monitors: MonitorRule[]) => void;
}

export function MonitorList({ monitors, prices, onChange }: Props) {
  async function toggle(id: string, enabled: boolean) {
    const res = await fetch(`/api/monitors/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled }),
    });
    if (!res.ok) return;
    const data = await res.json();
    onChange(monitors.map((m) => (m.id === id ? data.monitor : m)));
  }

  async function remove(id: string) {
    if (!confirm("确定删除这条监控规则？")) return;
    const res = await fetch(`/api/monitors/${id}`, { method: "DELETE" });
    if (!res.ok) return;
    onChange(monitors.filter((m) => m.id !== id));
  }

  function liveOf(rule: MonitorRule) {
    return prices.find(
      (p) =>
        p.market === rule.market &&
        p.symbol.toUpperCase() === rule.symbol.toUpperCase()
    );
  }

  if (monitors.length === 0) {
    return (
      <div className="panel p-8 text-center text-[var(--muted)]">
        还没有监控规则，在上方添加第一条约定。
      </div>
    );
  }

  return (
    <div className="panel overflow-hidden">
      <div className="px-5 py-4 border-b border-[var(--line)] flex items-center justify-between">
        <h2 className="text-lg font-semibold">监控列表</h2>
        <span className="text-sm text-[var(--muted)]">{monitors.length} 条</span>
      </div>
      <div className="divide-y divide-[var(--line)]">
        {monitors.map((rule) => {
          const live = liveOf(rule);
          return (
            <div
              key={rule.id}
              className="px-5 py-4 flex flex-col lg:flex-row lg:items-center gap-3 lg:gap-6"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-base font-semibold tracking-wide">
                    {rule.symbol}
                  </span>
                  <span
                    className={`chip ${
                      rule.market === "futures"
                        ? "bg-sky-500/15 text-sky-300"
                        : "bg-amber-500/15 text-amber-300"
                    }`}
                  >
                    {rule.market === "futures" ? "永续" : "现货"}
                  </span>
                  <span
                    className={`chip ${
                      rule.alertType === "price"
                        ? "bg-teal-500/15 text-teal-300"
                        : "bg-violet-500/15 text-violet-300"
                    }`}
                  >
                    {rule.alertType === "price" ? "价格" : "插针"}
                  </span>
                  {rule.alertType === "price" ? (
                    <span className="chip bg-white/5 text-[var(--muted)]">
                      {(rule.priceNotifyMode ?? "once") === "once"
                        ? "仅一次"
                        : "持续推送"}
                    </span>
                  ) : null}
                  {!rule.enabled ? (
                    <span className="chip bg-slate-500/20 text-slate-300">
                      已暂停
                    </span>
                  ) : null}
                </div>
                <p className="text-sm text-[var(--muted)] mt-1">
                  {describeRule(rule)}
                  {rule.note ? ` · ${rule.note}` : ""}
                </p>
                <p className="text-xs text-[var(--muted)] mt-1">
                  冷却 {rule.cooldownSeconds}s · 上次触发{" "}
                  {formatTime(rule.lastTriggeredAt)}
                </p>
              </div>

              <div className="lg:text-right">
                <div className="font-mono text-xl font-semibold tabular-nums">
                  {formatPrice(live?.price)}
                </div>
                <div className="text-xs text-[var(--muted)] mt-1">
                  {live ? `更新 ${formatTime(live.updatedAt)}` : "等待行情…"}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  className="btn btn-ghost text-sm"
                  type="button"
                  onClick={() => toggle(rule.id, !rule.enabled)}
                >
                  {rule.enabled ? "暂停" : "启用"}
                </button>
                <button
                  className="btn btn-danger text-sm"
                  type="button"
                  onClick={() => remove(rule.id)}
                >
                  删除
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
