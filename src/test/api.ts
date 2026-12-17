// APIのテストで共通に使う部品
import { NextRequest } from "next/server";
import { expect, vi } from "vitest";
import { POST as login } from "@/app/api/v1/auth/login/route";
import { TEST_PASSWORD } from "@/test/fixtures";

export { TEST_PASSWORD };

type RequestOptions = {
  method?: string;
  cookie?: string;
  csrf?: string;
  // オブジェクトはJSONにして送る。文字列はそのまま送る（壊れたJSONのテスト用）
  body?: unknown;
  query?: Record<string, string | number>;
  // 本文があるときのContent-Type。JSON以外のテスト用
  contentType?: string;
};

// path は /api/v1 より後ろ（例: "/auth/login"）
export function request(path: string, options: RequestOptions = {}) {
  const url = new URL(`https://example.test/api/v1${path}`);
  for (const [key, value] of Object.entries(options.query ?? {})) {
    url.searchParams.set(key, String(value));
  }

  const headers: Record<string, string> = {};
  if (options.cookie) headers.cookie = options.cookie;
  if (options.csrf) headers["x-csrf-token"] = options.csrf;

  const hasBody = options.body !== undefined;
  if (hasBody)
    headers["content-type"] = options.contentType ?? "application/json";

  return new NextRequest(url, {
    method: options.method ?? (hasBody ? "POST" : "GET"),
    headers,
    body: !hasBody
      ? undefined
      : typeof options.body === "string"
        ? options.body
        : JSON.stringify(options.body),
  });
}

export async function loginAs(email: string, password = TEST_PASSWORD) {
  const response = await login(
    request("/auth/login", { body: { email, password } }),
  );
  expect(response.status).toBe(200);
  const body = await response.json();
  const setCookie = response.headers.get("set-cookie") ?? "";
  return {
    body,
    setCookie,
    cookie: setCookie.split(";")[0],
    csrf: body.csrf_token as string,
  };
}

// 動的パス（/reports/{id}）のRoute Handlerに渡す第2引数。Next.js 16 では params は Promise
export function params<T extends Record<string, string>>(values: T) {
  return { params: Promise.resolve(values) };
}

// 日時だけを固定する（setTimeout などは止めない）。vi.setSystemTime で動かせる。
// 戻すには、afterEach で vi.useRealTimers() を呼ぶ
export function fixedNow(date: Date) {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(date);
}
