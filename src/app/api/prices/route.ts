import { NextResponse } from "next/server";
import { getMonitorEngine } from "@/lib/monitor-engine";

export async function GET() {
  const engine = getMonitorEngine();
  engine.start();
  engine.reloadRules();
  return NextResponse.json({
    prices: engine.getLivePrices(),
    connection: engine.getStatus(),
  });
}
