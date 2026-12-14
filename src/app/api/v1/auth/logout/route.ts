import { NextResponse } from "next/server";
import { route } from "@/lib/api/errors";
import {
  clearSessionCookie,
  deleteSession,
  requireSession,
} from "@/lib/auth/session";

// A-02
export const POST = route(async (request) => {
  const { db, session } = await requireSession(request);
  await deleteSession(db, session.tokenHash);

  const response = new NextResponse(null, { status: 204 });
  clearSessionCookie(response);
  return response;
});
