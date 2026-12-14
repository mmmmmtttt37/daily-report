import { NextRequest } from "next/server";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { POST as login } from "@/app/api/v1/auth/login/route";
import { POST as logout } from "@/app/api/v1/auth/logout/route";
import { GET as me } from "@/app/api/v1/auth/me/route";
import { getDb } from "@/lib/db";
import { hashPassword } from "@/lib/password";

const PASSWORD = "password-for-test";
const FAILED = "メールアドレスまたはパスワードが違います";
const START = new Date("2026-12-14T00:00:00Z");

const url = (path: string) => `https://example.test/api/v1/auth/${path}`;

function loginRequest(body: unknown, contentType = "application/json") {
  return new NextRequest(url("login"), {
    method: "POST",
    headers: { "content-type": contentType },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

function meRequest(cookie?: string) {
  return new NextRequest(url("me"), { headers: cookie ? { cookie } : {} });
}

function logoutRequest(cookie: string, csrfToken?: string) {
  const headers: Record<string, string> = { cookie };
  if (csrfToken) headers["x-csrf-token"] = csrfToken;
  return new NextRequest(url("logout"), { method: "POST", headers });
}

async function loginAs(email: string) {
  const response = await login(loginRequest({ email, password: PASSWORD }));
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

const minutesLater = (minutes: number) =>
  vi.setSystemTime(new Date(START.getTime() + minutes * 60 * 1000));

beforeAll(async () => {
  const db = await getDb();
  const passwordHash = await hashPassword(PASSWORD);
  const create = (
    code: string,
    extra: { managerId?: number; isActive?: boolean } = {},
  ) =>
    db.salesStaff.create({
      data: {
        employeeCode: code,
        name: code,
        email: `${code.toLowerCase()}@example.com`,
        passwordHash,
        ...extra,
      },
    });
  const manager = await create("M1");
  await create("S1", { managerId: manager.id });
  await create("X1", { managerId: manager.id, isActive: false });
});

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(START);
  const db = await getDb();
  await db.session.deleteMany();
  await db.salesStaff.update({
    where: { email: "s1@example.com" },
    data: { isActive: true },
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("ログイン", () => {
  it("TC-AUTH-01 利用者情報とCSRFトークン、属性付きのCookieを返す", async () => {
    const { body, setCookie, cookie, csrf } = await loginAs("s1@example.com");

    expect(body.user).toMatchObject({
      name: "S1",
      is_admin: false,
      has_subordinates: false,
    });
    expect(csrf).toBeTruthy();
    expect(setCookie).toMatch(/HttpOnly/i);
    expect(setCookie).toMatch(/Secure/i);
    expect(setCookie).toMatch(/SameSite=lax/i);

    // トークンそのものはDBに保存しない
    const sessions = await (await getDb()).session.findMany();
    expect(sessions).toHaveLength(1);
    expect(cookie).not.toContain(sessions[0].tokenHash);
  });

  it("部下がいる利用者は has_subordinates が true", async () => {
    const { body } = await loginAs("m1@example.com");
    expect(body.user.has_subordinates).toBe(true);
  });

  it.each([
    ["TC-AUTH-02 誤ったパスワード", "s1@example.com", "wrong-password"],
    ["TC-AUTH-03 存在しないメールアドレス", "none@example.com", PASSWORD],
    ["TC-AUTH-04 無効な営業", "x1@example.com", PASSWORD],
  ])("%s は同じ401になる", async (_name, email, password) => {
    const response = await login(loginRequest({ email, password }));

    expect(response.status).toBe(401);
    expect((await response.json()).error).toEqual({
      code: "UNAUTHORIZED",
      message: FAILED,
    });
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it("入力の誤りは422で、項目を示す", async () => {
    const response = await login(
      loginRequest({ email: "not-an-email", password: "" }),
    );

    expect(response.status).toBe(422);
    const { error } = await response.json();
    expect(error.details.map((d: { field: string }) => d.field)).toEqual([
      "email",
      "password",
    ]);
  });

  it.each([
    ["TC-API-01 壊れたJSON", "{", "application/json"],
    ["JSON以外のContent-Type", "{}", "text/plain"],
  ])("%s は400", async (_name, body, contentType) => {
    const response = await login(loginRequest(body, contentType));
    expect(response.status).toBe(400);
  });

  it("TC-API-04 内部エラーの詳細は返さない", async () => {
    const db = await getDb();
    vi.spyOn(db.salesStaff, "findUnique").mockRejectedValueOnce(
      new Error("SELECT secret"),
    );
    vi.spyOn(console, "error").mockImplementation(() => {});

    const response = await login(
      loginRequest({ email: "s1@example.com", password: PASSWORD }),
    );

    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain("secret");
  });
});

describe("ログインの確認とログアウト", () => {
  it("TC-AUTH-05 未ログインは401", async () => {
    expect((await me(meRequest())).status).toBe(401);
    expect((await me(meRequest("session=unknown"))).status).toBe(401);
  });

  it("A-03 はログインと同じ形で返す", async () => {
    const { body, cookie } = await loginAs("s1@example.com");
    const response = await me(meRequest(cookie));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(body);
  });

  it("TC-AUTH-06 ログアウト後は、同じCookieで401", async () => {
    const { cookie, csrf } = await loginAs("s1@example.com");

    expect((await logout(logoutRequest(cookie, csrf))).status).toBe(204);
    expect((await me(meRequest(cookie))).status).toBe(401);
  });

  it.each([undefined, "wrong-token"])(
    "TC-AUTH-07 CSRFトークンが %s の場合は403で、何も変わらない",
    async (csrfToken) => {
      const { cookie } = await loginAs("s1@example.com");

      expect((await logout(logoutRequest(cookie, csrfToken))).status).toBe(403);
      expect((await me(meRequest(cookie))).status).toBe(200);
    },
  );

  it("TC-AUTH-08 無効化された営業は、次の操作で401", async () => {
    const { cookie } = await loginAs("s1@example.com");
    const db = await getDb();
    await db.salesStaff.update({
      where: { email: "s1@example.com" },
      data: { isActive: false },
    });

    expect((await me(meRequest(cookie))).status).toBe(401);
  });
});

describe("セッションの有効期限", () => {
  it.each([
    [29, 200],
    [30, 401],
    [31, 401],
  ])("TC-AUTH-09 最後の操作から%i分後は%i", async (minutes, status) => {
    const { cookie } = await loginAs("s1@example.com");
    minutesLater(minutes);

    expect((await me(meRequest(cookie))).status).toBe(status);
  });

  it("TC-AUTH-10 操作のたびに30分を数え直す", async () => {
    const { cookie } = await loginAs("s1@example.com");

    minutesLater(29);
    expect((await me(meRequest(cookie))).status).toBe(200);
    minutesLater(58);
    expect((await me(meRequest(cookie))).status).toBe(200);
  });
});
