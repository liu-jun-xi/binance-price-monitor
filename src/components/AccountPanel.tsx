"use client";

import { useEffect, useState } from "react";

export function AccountPanel() {
  const [username, setUsername] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void (async () => {
      const res = await fetch("/api/auth/me");
      if (!res.ok) return;
      const data = await res.json();
      setUsername(data.username ?? "");
      setNewUsername(data.username ?? "");
    })();
  }, []);

  async function save() {
    setSaving(true);
    setMsg("");
    setError("");
    if (newPassword && newPassword !== confirmPassword) {
      setError("两次输入的新密码不一致");
      setSaving(false);
      return;
    }
    try {
      const res = await fetch("/api/auth/account", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword,
          newUsername: newUsername.trim(),
          newPassword: newPassword || "",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "修改失败");
        return;
      }
      setUsername(data.username);
      setNewUsername(data.username);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setMsg("账号信息已更新");
    } catch {
      setError("网络错误");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="panel p-5 space-y-4">
      <div>
        <h2 className="text-lg font-semibold">账号设置</h2>
        <p className="text-sm text-[var(--muted)] mt-1">
          当前用户：<span className="text-white font-medium">{username || "—"}</span>
          。修改后请牢记新凭据。
        </p>
      </div>

      <label className="space-y-1.5 text-sm block">
        <span className="text-[var(--muted)]">当前密码（必填）</span>
        <input
          className="field"
          type="password"
          autoComplete="current-password"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
        />
      </label>

      <label className="space-y-1.5 text-sm block">
        <span className="text-[var(--muted)]">新用户名</span>
        <input
          className="field"
          autoComplete="username"
          value={newUsername}
          onChange={(e) => setNewUsername(e.target.value)}
        />
      </label>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <label className="space-y-1.5 text-sm block">
          <span className="text-[var(--muted)]">新密码（留空则不改）</span>
          <input
            className="field"
            type="password"
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="至少 6 位"
          />
        </label>
        <label className="space-y-1.5 text-sm block">
          <span className="text-[var(--muted)]">确认新密码</span>
          <input
            className="field"
            type="password"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
          />
        </label>
      </div>

      <button
        className="btn btn-primary"
        type="button"
        onClick={save}
        disabled={saving || !currentPassword || !newUsername.trim()}
      >
        {saving ? "保存中…" : "保存账号"}
      </button>

      {error ? <p className="text-sm text-[var(--down)]">{error}</p> : null}
      {msg ? <p className="text-sm text-teal-300">{msg}</p> : null}
    </div>
  );
}
