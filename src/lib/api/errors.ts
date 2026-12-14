import { NextResponse, type NextRequest } from "next/server";

// doc/API_SCHEME.md 1.4
const STATUS = {
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  VALIDATION_ERROR: 422,
  INTERNAL_ERROR: 500,
} as const;

export type ErrorDetail = { field: string; message: string };

export class ApiError extends Error {
  constructor(
    readonly code: keyof typeof STATUS,
    message: string,
    readonly details?: ErrorDetail[],
  ) {
    super(message);
  }
}

function errorResponse(error: unknown): NextResponse {
  let apiError: ApiError;
  if (error instanceof ApiError) {
    apiError = error;
  } else {
    // 内部の情報は応答に含めず、サーバーのログにだけ残す
    console.error(error);
    apiError = new ApiError("INTERNAL_ERROR", "サーバーでエラーが発生しました");
  }

  const { code, message, details } = apiError;
  return NextResponse.json(
    { error: { code, message, details } },
    { status: STATUS[code] },
  );
}

/** Route Handlerの例外を、共通のエラー形式に変換する */
export function route(handler: (request: NextRequest) => Promise<Response>) {
  return async (request: NextRequest): Promise<Response> => {
    try {
      return await handler(request);
    } catch (error) {
      return errorResponse(error);
    }
  };
}
