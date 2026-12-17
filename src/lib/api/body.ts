import type { NextRequest } from "next/server";
import type { z } from "zod";
import { ApiError } from "@/lib/api/errors";

/** zodのpathを、API仕様書の形式の文字列にする（例: ["visits", 1, "content"] → visits[1].content）。
 * キーに `.` や `[` を含む動的なキー（z.record）は区別できない。仕様では使わない */
export function formatFieldPath(path: readonly PropertyKey[]): string {
  return path.reduce<string>((result, segment) => {
    if (typeof segment === "number") return `${result}[${segment}]`;
    const key = String(segment);
    return result === "" ? key : `${result}.${key}`;
  }, "");
}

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
        field: formatFieldPath(issue.path),
        message: issue.message,
      })),
    );
  }
  return result.data;
}
