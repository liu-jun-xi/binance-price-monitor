"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { AlertLog, LivePrice, MonitorRule } from "@/lib/types";
import { AccountPanel } from "./AccountPanel";
import { AlertLogs } from "./AlertLogs";
import { MonitorForm } from "./MonitorForm";
import { MonitorList } from "./MonitorList";
import { SettingsPanel } from "./SettingsPanel";

type Tab = "monitors" | "settings" | "account";

export function Dashboard() {
  const router = useRouter();
  const [monitors, setMonitors] = useState<MonitorRule[]>([]);
  const [prices, setPrices] = useState<LivePrice[]>([]);
  const [logs, setLogs] = useState<AlertLog[]>([]);
  const [tab, setTab] = useState<Tab>("monitors");
  const [connectionHint, setConnectionHint] = useState("");
  const [username, setUsername] = useState("");

  const applyConnection = useCallback(
    (
      c:
        | {
            status?: { spot?: string; futures?: string };
            lastError?: string;
            subscribed?: string[];
          }
        | undefined,
      priceCount: number
    ) => {
      if (!c) {
        setConnectionHint("");
        return;
      }
      const bad =
        c.status?.futures === "error" ||
        c.status?.spot === "error" ||
        (Boolean(c.subscribed?.length) && priceCount === 0);
      if (bad) {
        setConnectionHint(
          c.lastError
            ? `币安行情连接异常：${c.lastError}。国内网络通常需设置 HTTPS_PROXY 后重启。`
            : "币安行情暂未连通。国内网络请配置代理（HTTPS_PROXY）后重启服务。"
        );
      } else if (
        c.status?.futures === "connected" ||
        c.status?.spot === "connected"
      ) {
        setConnectionHint("");
      }
    },
    []
  );

  const refreshMeta = useCallback(async () => {
    const [mRes, lRes] = await Promise.all([
      fetch("/api/monitors"),
      fetch("/api/logs?limit=40"),
    ]);
    if (mRes.status === 401) {
      router.replace("/login");
      return;
    }
    const [m, l] = await Promise.all([mRes.json(), lRes.json()]);
    setMonitors(m.monitors ?? []);
    setLogs(l.logs ?? []);
  }, [router]);

  useEffect(() => {
    void (async () => {
      const res = await fetch("/api/auth/me");
      if (res.ok) {
        const data = await res.json();
        setUsername(data.username ?? "");
      }
    })();
    void refreshMeta();
    const t = setInterval(() => void refreshMeta(), 3000);
    return () => clearInterval(t);
  }, [refreshMeta]);

  useEffect(() => {
    const es = new EventSource("/api/prices/stream");
    es.onmessage = (ev) => {
      try {
        const data = JSON.parse(ev.data) as {
          prices?: LivePrice[];
          connection?: {
            status?: { spot?: string; futures?: string };
            lastError?: string;
            subscribed?: string[];
          };
        };
        const nextPrices = data.prices ?? [];
        setPrices(nextPrices);
        applyConnection(data.connection, nextPrices.length);
      } catch {
        /* ignore malformed chunk */
      }
    };
    es.onerror = () => {
      // EventSource 会自动重连；短暂失败时回退拉一次
      void fetch("/api/prices")
        .then((r) => {
          if (r.status === 401) {
            router.replace("/login");
            return null;
          }
          return r.json();
        })
        .then((data) => {
          if (!data) return;
          const nextPrices = data.prices ?? [];
          setPrices(nextPrices);
          applyConnection(data.connection, nextPrices.length);
        })
        .catch(() => undefined);
    };
    return () => es.close();
  }, [applyConnection, router]);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  const liveCount = prices.length;
  const activeCount = monitors.filter((m) => m.enabled).length;

  return (
    <div className="min-h-screen">
      <header className="border-b border-[var(--line)] backdrop-blur-md bg-black/20 sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 py-4 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-6">
          <div className="flex items-center gap-3 min-w-0">
            <div className="live-dot" />
            <div>
              <h1 className="text-xl font-semibold tracking-tight">币安价格监控</h1>
              <p className="text-xs text-[var(--muted)]">
                现货 / U 本位永续 · 企业微信 & 飞书推送
              </p>
            </div>
          </div>
          <div className="sm:ml-auto flex flex-wrap items-center gap-3 text-sm text-[var(--muted)]">
            <span>
              启用 <strong className="text-white">{activeCount}</strong>
            </span>
            <span>
              实时行情 <strong className="text-white">{liveCount}</strong>
            </span>
            <div className="flex rounded-lg border border-[var(--line)] overflow-hidden">
              {(
                [
                  ["monitors", "监控"],
                  ["settings", "推送设置"],
                  ["account", "账号"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={`px-3 py-1.5 ${
                    tab === id ? "bg-white/10 text-white" : ""
                  }`}
                  onClick={() => setTab(id)}
                >
                  {label}
                </button>
              ))}
            </div>
            {username ? (
              <span className="text-xs text-white/80">{username}</span>
            ) : null}
            <button className="btn btn-ghost text-sm py-1.5" type="button" onClick={logout}>
              退出
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-6 space-y-5">
        {connectionHint ? (
          <div className="panel px-4 py-3 text-sm text-amber-200 border-amber-500/30">
            {connectionHint}
          </div>
        ) : null}
        {tab === "settings" ? (
          <SettingsPanel />
        ) : tab === "account" ? (
          <AccountPanel />
        ) : (
          <>
            <MonitorForm
              onCreated={(m) => {
                setMonitors((prev) => [m, ...prev]);
              }}
            />
            <MonitorList
              monitors={monitors}
              prices={prices}
              onChange={setMonitors}
            />
            <AlertLogs logs={logs} />
          </>
        )}
      </main>
    </div>
  );
}
