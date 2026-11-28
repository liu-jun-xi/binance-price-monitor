import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/db";
import { sessionCookieName, verifySessionToken } from "@/lib/session";

export async function GET() {
  const jar = await cookies();
  const session = await verifySessionToken(
    jar.get(sessionCookieName())?.value
  );
  if (!session) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }
  const user = getAuthUser();
  return NextResponse.json({ username: user.username });
}
