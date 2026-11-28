"use client";

import { FormEvent, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";

function LoginForm() {
  const router = useRouter();
  const search = useSearchParams();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "登录失败");
        return;
      }
      const next = search.get("next") || "/";
      router.replace(next);
      router.refresh();
    } catch {
      setError("网络错误");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <form
        onSubmit={onSubmit}
        className="panel w-full max-w-md p-7 space-y-5 shadow-[0_20px_60px_rgba(0,0,0,0.35)]"
      >
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="live-dot" />
            <h1 className="text-xl font-semibold tracking-tight">币安价格监控</h1>
          </div>
          <p className="text-sm text-[var(--muted)]">登录后继续盯盘</p>
        </div>

        <label className="space-y-1.5 text-sm block">
          <span className="text-[var(--muted)]">用户名</span>
          <input
            className="field"
            autoComplete="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />
        </label>

        <label className="space-y-1.5 text-sm block">
          <span className="text-[var(--muted)]">密码</span>
          <input
            className="field"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>

        {error ? <p className="text-sm text-[var(--down)]">{error}</p> : null}

        <button className="btn btn-primary w-full" type="submit" disabled={loading}>
          {loading ? "登录中…" : "登录"}
        </button>
      </form>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-[var(--muted)]">
          加载中…
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
