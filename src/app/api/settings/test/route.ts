import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSettings } from "@/lib/db";
import { sendFeishu, sendWecom } from "@/lib/notify";

const schema = z.object({
  channel: z.enum(["wecom", "feishu"]),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { channel } = schema.parse(body);
    const settings = getSettings();
    const text = `【测试消息】币安价格监控连通成功 · ${new Date().toLocaleString("zh-CN")}`;
    const ok =
      channel === "wecom"
        ? await sendWecom(text, settings.wecomWebhook)
        : await sendFeishu(text, settings.feishuWebhook);
    if (!ok) {
      return NextResponse.json(
        { error: "发送失败，请检查 Webhook 地址" },
        { status: 400 }
      );
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: err.flatten() }, { status: 400 });
    }
    return NextResponse.json({ error: "测试失败" }, { status: 500 });
  }
}
