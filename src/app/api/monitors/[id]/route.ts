import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { deleteMonitor, getMonitor, updateMonitor } from "@/lib/db";
import { getMonitorEngine } from "@/lib/monitor-engine";

const patchSchema = z.object({
  symbol: z.string().min(1).optional(),
  market: z.enum(["spot", "futures"]).optional(),
  enabled: z.boolean().optional(),
  alertType: z.enum(["price", "velocity"]).optional(),
  targetPrice: z.number().positive().nullable().optional(),
  priceDirection: z.enum(["above", "below"]).nullable().optional(),
  priceNotifyMode: z.enum(["once", "repeat"]).nullable().optional(),
  windowSeconds: z.number().int().positive().nullable().optional(),
  changePercent: z.number().positive().nullable().optional(),
  changeAbsolute: z.number().positive().nullable().optional(),
  velocityMode: z.enum(["percent", "absolute"]).nullable().optional(),
  velocityDirection: z.enum(["up", "down", "both"]).nullable().optional(),
  note: z.string().max(200).nullable().optional(),
  cooldownSeconds: z.number().int().min(0).optional(),
});

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const monitor = getMonitor(id);
  if (!monitor) {
    return NextResponse.json({ error: "未找到" }, { status: 404 });
  }
  return NextResponse.json({ monitor });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();
    const parsed = patchSchema.parse(body);
    const cleaned = Object.fromEntries(
      Object.entries(parsed).map(([k, v]) => [k, v === null ? undefined : v])
    );
    const monitor = updateMonitor(id, cleaned);
    if (!monitor) {
      return NextResponse.json({ error: "未找到" }, { status: 404 });
    }
    getMonitorEngine().reloadRules();
    return NextResponse.json({ monitor });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: err.flatten() }, { status: 400 });
    }
    return NextResponse.json({ error: "更新失败" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const ok = deleteMonitor(id);
  if (!ok) {
    return NextResponse.json({ error: "未找到" }, { status: 404 });
  }
  getMonitorEngine().reloadRules();
  return NextResponse.json({ ok: true });
}
