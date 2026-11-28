import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthUser, updateAuthUser } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/password";
import {
  createSessionToken,
  sessionCookieName,
  sessionCookieOptions,
  verifySessionToken,
} from "@/lib/session";

const schema = z.object({
  currentPassword: z.string().min(1),
  newUsername: z
    .string()
    .min(2, "用户名至少 2 位")
    .max(32)
    .regex(/^[a-zA-Z0-9_\u4e00-\u9fa5-]+$/, {
      message: "用户名仅支持字母、数字、下划线、中文",
    }),
  newPassword: z.string().max(64).optional().default(""),
});

export async function PUT(req: NextRequest) {
  try {
    const jar = await cookies();
    const session = await verifySessionToken(
      jar.get(sessionCookieName())?.value
    );
    if (!session) {
      return NextResponse.json({ error: "未登录" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = schema.parse(body);
    const user = getAuthUser();

    if (!verifyPassword(parsed.currentPassword, user.passwordHash)) {
      return NextResponse.json({ error: "当前密码不正确" }, { status: 400 });
    }

    const nextPassword =
      parsed.newPassword && parsed.newPassword.length > 0
        ? parsed.newPassword
        : parsed.currentPassword;

    if (nextPassword.length < 6) {
      return NextResponse.json(
        { error: "新密码至少 6 位" },
        { status: 400 }
      );
    }

    const updated = updateAuthUser({
      username: parsed.newUsername,
      passwordHash: hashPassword(nextPassword),
    });

    const token = await createSessionToken(updated.username);
    const res = NextResponse.json({
      ok: true,
      username: updated.username,
    });
    res.cookies.set(sessionCookieName(), token, sessionCookieOptions());
    return res;
  } catch (err) {
    if (err instanceof z.ZodError) {
      const msg =
        err.errors[0]?.message || "参数无效";
      return NextResponse.json({ error: msg }, { status: 400 });
    }
    return NextResponse.json({ error: "修改失败" }, { status: 500 });
  }
}
