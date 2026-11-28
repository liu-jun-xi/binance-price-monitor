import { getSettings } from "./db";

async function postJson(url: string, body: unknown): Promise<boolean> {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      console.error("[notify] HTTP", res.status, await res.text());
      return false;
    }
    const data = (await res.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;
    // WeCom: errcode === 0; Feishu: code === 0
    if ("errcode" in data && Number(data.errcode) !== 0) {
      console.error("[notify] WeCom error", data);
      return false;
    }
    if ("code" in data && Number(data.code) !== 0) {
      console.error("[notify] Feishu error", data);
      return false;
    }
    return true;
  } catch (err) {
    console.error("[notify] failed", err);
    return false;
  }
}

export async function sendWecom(text: string, webhook?: string): Promise<boolean> {
  const url = webhook ?? getSettings().wecomWebhook;
  if (!url) return false;
  return postJson(url, {
    msgtype: "text",
    text: { content: text },
  });
}

export async function sendFeishu(text: string, webhook?: string): Promise<boolean> {
  const url = webhook ?? getSettings().feishuWebhook;
  if (!url) return false;
  return postJson(url, {
    msg_type: "text",
    content: { text },
  });
}

export async function notifyAll(message: string): Promise<boolean> {
  const settings = getSettings();
  const tasks: Promise<boolean>[] = [];
  if (settings.notifyChannels.includes("wecom") && settings.wecomWebhook) {
    tasks.push(sendWecom(message, settings.wecomWebhook));
  }
  if (settings.notifyChannels.includes("feishu") && settings.feishuWebhook) {
    tasks.push(sendFeishu(message, settings.feishuWebhook));
  }
  if (tasks.length === 0) {
    console.warn("[notify] no webhook configured");
    return false;
  }
  const results = await Promise.all(tasks);
  return results.some(Boolean);
}
