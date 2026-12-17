import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { ApiError, route } from "@/lib/api/errors";

const request = () => new NextRequest("https://example.test/api/v1/reports/1");

describe("route", () => {
  it("第2引数（context）をそのままハンドラーに渡す", async () => {
    const context = { params: Promise.resolve({ report_id: "7" }) };
    const handler = route(
      async (
        _request: NextRequest,
        ctx: { params: Promise<{ report_id: string }> },
      ) => Response.json(await ctx.params),
    );

    const response = await handler(request(), context);

    expect(await response.json()).toEqual({ report_id: "7" });
  });

  it("ApiError を共通のエラー形式に変換する", async () => {
    const handler = route(async (): Promise<Response> => {
      throw new ApiError("NOT_FOUND", "見つかりません");
    });

    const response = await handler(request());

    expect(response.status).toBe(404);
    expect((await response.json()).error.code).toBe("NOT_FOUND");
  });
});
