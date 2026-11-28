import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createMonitor, listMonitors } from "@/lib/db";
import { getMonitorEngine } from "@/lib/monitor-engine";

const createSchema = z.object({
  symbol: z.string().min(1),
  market: z.enum(["spot", "futures"]),
  enabled: z.boolean().default(true),
  alertType: z.enum(["price", "velocity"]),
  targetPrice: z.number().positive().optional(),
  priceDirection: z.enum(["above", "below"]).optional(),
  priceNotifyMode: z.enum(["once", "repeat"]).optional(),
  windowSeconds: z.number().int().positive().optional(),
  changePercent: z.number().positive().optional(),
  changeAbsolute: z.number().positive().optional(),
  velocityMode: z.enum(["percent", "absolute"]).optional(),
  velocityDirection: z.enum(["up", "down", "both"]).optional(),
  note: z.string().max(200).optional(),
  cooldownSeconds: z.number().int().min(0).default(60),
});

export async function GET() {
  return NextResponse.json({ monitors: listMonitors() });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = createSchema.parse(body);

    if (parsed.alertType === "price") {
      if (parsed.targetPrice == null || !parsed.priceDirection) {
        return NextResponse.json(
          { error: "价格监控需要 targetPrice 与 priceDirection" },
          { status: 400 }
        );
      }
      if (!parsed.priceNotifyMode) {
        parsed.priceNotifyMode = "once";
      }
    } else {
      if (!parsed.windowSeconds || !parsed.velocityMode) {
        return NextResponse.json(
          { error: "速度监控需要 windowSeconds 与 velocityMode" },
          { status: 400 }
        );
      }
      if (
        parsed.velocityMode === "percent" &&
        parsed.changePercent == null
      ) {
        return NextResponse.json(
          { error: "百分比模式需要 changePercent" },
          { status: 400 }
        );
      }
      if (
        parsed.velocityMode === "absolute" &&
        parsed.changeAbsolute == null
      ) {
        return NextResponse.json(
          { error: "绝对金额模式需要 changeAbsolute" },
          { status: 400 }
        );
      }
    }

    const monitor = createMonitor(parsed);
    getMonitorEngine().reloadRules();
    return NextResponse.json({ monitor }, { status: 201 });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: err.flatten() }, { status: 400 });
    }
    console.error(err);
    return NextResponse.json({ error: "创建失败" }, { status: 500 });
  }
}
