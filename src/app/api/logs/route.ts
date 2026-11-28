import { NextRequest, NextResponse } from "next/server";
import { listAlertLogs } from "@/lib/db";

export async function GET(req: NextRequest) {
  const limit = Number(req.nextUrl.searchParams.get("limit") || 50);
  return NextResponse.json({ logs: listAlertLogs(Math.min(limit, 200)) });
}
