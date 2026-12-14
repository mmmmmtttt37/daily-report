import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";
import type { PrismaClient, SalesStaff } from "@/generated/prisma/client";
import { ApiError } from "@/lib/api/errors";
import { getDb } from "@/lib/db";

export const SESSION_COOKIE = "session";
const IDLE_TIMEOUT_MS = 30 * 60 * 1000;

const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: "lax",
  path: "/",
} as const;

const newToken = () => randomBytes(32).toString("base64url");
const hashToken = (token: string) =>
  createHash("sha256").update(token).digest("hex");

function sameValue(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export async function createSession(db: PrismaClient, salesStaffId: number) {
  const token = newToken();
  const csrfToken = newToken();
  const now = new Date();
  await db.session.create({
    data: {
      tokenHash: hashToken(token),
      salesStaffId,
      csrfToken,
      lastAccessedAt: now,
      createdAt: now,
    },
  });
  return { token, csrfToken };
}

/** このリクエストのCookieのセッションと、利用者の期限切れのセッションを削除する */
export async function discardOldSessions(
  db: PrismaClient,
  request: NextRequest,
  salesStaffId: number,
) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const expiredBefore = new Date(Date.now() - IDLE_TIMEOUT_MS);
  await db.session.deleteMany({
    where: {
      OR: [
        { salesStaffId, lastAccessedAt: { lte: expiredBefore } },
        ...(token ? [{ tokenHash: hashToken(token) }] : []),
      ],
    },
  });
}

export async function deleteSession(db: PrismaClient, tokenHash: string) {
  await db.session.deleteMany({ where: { tokenHash } });
}

/**
 * ログイン中であることを確認し、最後の操作日時を更新する。
 * GETとHEAD以外は、CSRFトークンも確認する。
 */
export async function requireSession(request: NextRequest) {
  const unauthorized = () =>
    new ApiError("UNAUTHORIZED", "ログインしてください");

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!token) throw unauthorized();

  const db = await getDb();
  const tokenHash = hashToken(token);
  const session = await db.session.findUnique({
    where: { tokenHash },
    include: { salesStaff: true },
  });
  if (!session) throw unauthorized();

  const idle = Date.now() - session.lastAccessedAt.getTime();
  if (idle >= IDLE_TIMEOUT_MS || !session.salesStaff.isActive) {
    await deleteSession(db, tokenHash);
    throw unauthorized();
  }

  if (request.method !== "GET" && request.method !== "HEAD") {
    const csrfToken = request.headers.get("x-csrf-token");
    if (!csrfToken || !sameValue(csrfToken, session.csrfToken)) {
      throw new ApiError("FORBIDDEN", "CSRFトークンが不正です");
    }
  }

  await db.session.updateMany({
    where: { tokenHash },
    data: { lastAccessedAt: new Date() },
  });
  return { db, session, user: session.salesStaff };
}

export function setSessionCookie(response: NextResponse, token: string) {
  response.cookies.set(SESSION_COOKIE, token, COOKIE_OPTIONS);
}

export function clearSessionCookie(response: NextResponse) {
  response.cookies.set(SESSION_COOKIE, "", { ...COOKIE_OPTIONS, maxAge: 0 });
}

/** A-01、A-03で返す利用者の情報 */
export async function toUserResponse(db: PrismaClient, staff: SalesStaff) {
  const subordinates = await db.salesStaff.count({
    where: { managerId: staff.id },
  });
  return {
    sales_staff_id: staff.id,
    name: staff.name,
    is_admin: staff.isAdmin,
    has_subordinates: subordinates > 0,
  };
}
