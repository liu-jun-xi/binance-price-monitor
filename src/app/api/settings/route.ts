import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSettings, saveSettings } from "@/lib/db";

const webhook = z.union([z.literal(""), z.string().url()]);

const schema = z.object({
  wecomWebhook: webhook.default(""),
  feishuWebhook: webhook.default(""),
  notifyChannels: z
    .array(z.enum(["wecom", "feishu"]))
    .default(["wecom", "feishu"]),
});

export async function GET() {
  return NextResponse.json({ settings: getSettings() });
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = schema.parse(body);
    const settings = saveSettings(parsed);
    return NextResponse.json({ settings });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: err.flatten() }, { status: 400 });
    }
    return NextResponse.json({ error: "保存失败" }, { status: 500 });
  }
}
