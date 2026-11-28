import { NextRequest, NextResponse } from "next/server";
import { listSymbols } from "@/lib/binance";
import type { MarketType } from "@/lib/types";

export async function GET(req: NextRequest) {
  const market = (req.nextUrl.searchParams.get("market") ||
    "futures") as MarketType;
  if (market !== "spot" && market !== "futures") {
    return NextResponse.json({ error: "market 无效" }, { status: 400 });
  }
  try {
    const q = (req.nextUrl.searchParams.get("q") || "").toUpperCase();
    let symbols = await listSymbols(market);
    if (q) {
      symbols = symbols.filter(
        (s) =>
          s.symbol.includes(q) ||
          s.baseAsset.includes(q) ||
          s.quoteAsset.includes(q)
      );
    }
    return NextResponse.json({
      symbols: symbols.slice(0, 80).map((s) => s.symbol),
    });
  } catch (err) {
    console.error(err);
    // Soft-fail: UI still allows typing symbols manually
    return NextResponse.json({
      symbols: [],
      warning:
        "无法连接币安交易对列表，请确认网络/代理。仍可手动输入如 BTCUSDT。",
    });
  }
}
