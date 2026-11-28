"use client";

import { useEffect, useState } from "react";
import type { AppSettings } from "@/lib/types";

export function SettingsPanel() {
  const [settings, setSettings] = useState<AppSettings>({
    wecomWebhook: "",
    feishuWebhook: "",
    notifyChannels: ["wecom", "feishu"],
  });
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    void (async () => {
      const res = await fetch("/api/settings");
      const data = await res.json();
      if (data.settings) setSettings(data.settings);
    })();
  }, []);

  function toggleChannel(channel: "wecom" | "feishu") {
    setSettings((prev) => {
      const has = prev.notifyChannels.includes(channel);
      return {
        ...prev,
        notifyChannels: has
          ? prev.notifyChannels.filter((c) => c !== channel)
          : [...prev.notifyChannels, channel],
      };
    });
  }

  async function save() {
    setSaving(true);
    setMsg("");
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg("保存失败");
        return;
      }
      setSettings(data.settings);
      setMsg("已保存");
    } finally {
      setSaving(false);
    }
  }

  async function test(channel: "wecom" | "feishu") {
    setMsg("");
    const res = await fetch("/api/settings/test", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ channel }),
    });
    if (res.ok) setMsg(`${channel === "wecom" ? "企业微信" : "飞书"}测试消息已发送`);
    else setMsg("测试失败，请检查 Webhook");
  }

  return (
    <div className="panel p-5 space-y-4">
      <div>
        <h2 className="text-lg font-semibold">推送设置</h2>
        <p className="text-sm text-[var(--muted)] mt-1">
          填入企业微信 / 飞书群机器人 Webhook，触发后会同步推送
        </p>
      </div>

      <label className="space-y-1.5 text-sm block">
        <span className="text-[var(--muted)]">企业微信 Webhook</span>
        <input
          className="field font-mono text-xs md:text-sm"
          value={settings.wecomWebhook}
          onChange={(e) =>
            setSettings((s) => ({ ...s, wecomWebhook: e.target.value.trim() }))
          }
          placeholder="https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=..."
        />
      </label>

      <label className="space-y-1.5 text-sm block">
        <span className="text-[var(--muted)]">飞书 Webhook</span>
        <input
          className="field font-mono text-xs md:text-sm"
          value={settings.feishuWebhook}
          onChange={(e) =>
            setSettings((s) => ({ ...s, feishuWebhook: e.target.value.trim() }))
          }
          placeholder="https://open.feishu.cn/open-apis/bot/v2/hook/..."
        />
      </label>

      <div className="flex flex-wrap gap-4 text-sm">
        <label className="inline-flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={settings.notifyChannels.includes("wecom")}
            onChange={() => toggleChannel("wecom")}
          />
          启用企业微信
        </label>
        <label className="inline-flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={settings.notifyChannels.includes("feishu")}
            onChange={() => toggleChannel("feishu")}
          />
          启用飞书
        </label>
      </div>

      <div className="flex flex-wrap gap-2">
        <button className="btn btn-primary" type="button" onClick={save} disabled={saving}>
          {saving ? "保存中…" : "保存设置"}
        </button>
        <button className="btn btn-ghost" type="button" onClick={() => test("wecom")}>
          测试企业微信
        </button>
        <button className="btn btn-ghost" type="button" onClick={() => test("feishu")}>
          测试飞书
        </button>
      </div>

      {msg ? <p className="text-sm text-teal-300">{msg}</p> : null}
    </div>
  );
}
