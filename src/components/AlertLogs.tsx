"use client";

import { formatTime } from "@/lib/format";
import type { AlertLog } from "@/lib/types";

interface Props {
  logs: AlertLog[];
}

export function AlertLogs({ logs }: Props) {
  return (
    <div className="panel overflow-hidden">
      <div className="px-5 py-4 border-b border-[var(--line)]">
        <h2 className="text-lg font-semibold">告警记录</h2>
      </div>
      {logs.length === 0 ? (
        <div className="p-8 text-center text-[var(--muted)] text-sm">
          暂无告警。触发后会显示在这里，并推送到机器人。
        </div>
      ) : (
        <ul className="divide-y divide-[var(--line)] max-h-[420px] overflow-auto">
          {logs.map((log) => (
            <li key={log.id} className="px-5 py-3 text-sm">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="font-mono font-semibold">{log.symbol}</span>
                <span className="chip bg-white/5 text-[var(--muted)]">
                  {log.market === "futures" ? "永续" : "现货"}
                </span>
                <span className="chip bg-white/5 text-[var(--muted)]">
                  {log.alertType === "price" ? "价格" : "插针"}
                </span>
                <span
                  className={`chip ${
                    log.notifyOk
                      ? "bg-emerald-500/15 text-emerald-300"
                      : "bg-rose-500/15 text-rose-300"
                  }`}
                >
                  {log.notifyOk ? "已推送" : "推送失败"}
                </span>
                <span className="text-xs text-[var(--muted)] ml-auto">
                  {formatTime(log.createdAt)}
                </span>
              </div>
              <p className="text-[var(--muted)] leading-relaxed">{log.message}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
