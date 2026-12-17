import { ApiError } from "@/lib/api/errors";

// PrismaのIntは32ビットの符号付き整数
const MAX_ID = 2_147_483_647;

/** パスのIDを読む。1以上の整数の文字列だけを受け付け、それ以外は422 */
export function parseId(value: string): number {
  const id = /^[1-9][0-9]*$/.test(value) ? Number(value) : NaN;
  if (!Number.isSafeInteger(id) || id > MAX_ID) {
    throw new ApiError("VALIDATION_ERROR", "IDの形式が不正です");
  }
  return id;
}
