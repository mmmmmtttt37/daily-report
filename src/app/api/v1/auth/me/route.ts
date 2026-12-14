import { NextResponse } from "next/server";
import { route } from "@/lib/api/errors";
import { requireSession, toUserResponse } from "@/lib/auth/session";

// A-03
export const GET = route(async (request) => {
  const { db, session, user } = await requireSession(request);

  const response = NextResponse.json({
    user: await toUserResponse(db, user),
    csrf_token: session.csrfToken,
  });
  response.headers.set("Cache-Control", "no-store");
  return response;
});
