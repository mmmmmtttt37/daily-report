import type { NextRequest } from "next/server";
import type { z } from "zod";
import { ApiError } from "@/lib/api/errors";

/** JSONの本文を読み、入力チェックする。形式の誤りは400、内容の誤りは422 */
export async function readBody<T>(
  request: NextRequest,
  schema: z.ZodType<T>,
): Promise<T> {
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    throw new ApiError(
      "BAD_REQUEST",
      "Content-Type は application/json を指定してください",
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new ApiError("BAD_REQUEST", "JSONの形式が不正です");
  }

  const result = schema.safeParse(body);
  if (!result.success) {
    throw new ApiError(
      "VALIDATION_ERROR",
      "入力内容に誤りがあります",
      result.error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      })),
    );
  }
  return result.data;
}
