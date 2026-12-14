import { NextResponse } from "next/server";
import { z } from "zod";
import { readBody } from "@/lib/api/body";
import { ApiError, route } from "@/lib/api/errors";
import {
  createSession,
  discardOldSessions,
  setSessionCookie,
  toUserResponse,
} from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/password";

const loginSchema = z.object({
  email: z.email("メールアドレスの形式で入力してください"),
  password: z
    .string("パスワードを入力してください")
    .min(1, "パスワードを入力してください"),
});

// 利用者がいない場合も同じ時間がかかるように、照合に使うハッシュ
const dummyHash = hashPassword("dummy-password");

// A-01
export const POST = route(async (request) => {
  const { email, password } = await readBody(request, loginSchema);
  const db = await getDb();

  const staff = await db.salesStaff.findUnique({ where: { email } });
  const matched = await verifyPassword(
    staff?.passwordHash ?? (await dummyHash),
    password,
  );
  if (!staff || !matched || !staff.isActive) {
    throw new ApiError(
      "UNAUTHORIZED",
      "メールアドレスまたはパスワードが違います",
    );
  }

  await discardOldSessions(db, request, staff.id);
  const { token, csrfToken } = await createSession(db, staff.id);

  const response = NextResponse.json({
    user: await toUserResponse(db, staff),
    csrf_token: csrfToken,
  });
  response.headers.set("Cache-Control", "no-store");
  setSessionCookie(response, token);
  return response;
});
