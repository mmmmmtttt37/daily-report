import { beforeAll, describe, expect, it } from "vitest";
import { getDb } from "@/lib/db";
import { addDays } from "@/lib/report-date";
import { resetData, seedTestData, type TestData } from "@/test/fixtures";

// 日本時間 2026-12-15 12:00
const NOW = new Date("2026-12-15T03:00:00Z");

let data: TestData;

beforeAll(async () => {
  const db = await getDb();
  await resetData(db);
  data = await seedTestData(db, { today: NOW });
});

describe("テストデータ（TEST_DEFINITION 2章）", () => {
  it("営業8人が、社員番号の順に M1 < S1 < S2 < X1 と並ぶ", async () => {
    const db = await getDb();
    const staff = await db.salesStaff.findMany({
      orderBy: { employeeCode: "asc" },
    });

    expect(staff).toHaveLength(8);
    const codes = staff.map((s) => s.employeeCode);
    expect(codes).toEqual(["ADM", "BOSS", "M1", "M2", "S1", "S2", "S3", "X1"]);
    expect(codes.indexOf("M1")).toBeLessThan(codes.indexOf("S1"));
    expect(codes.indexOf("S2")).toBeLessThan(codes.indexOf("X1"));
  });

  it("上長の関係、管理者、無効が 2.1 のとおり", async () => {
    const db = await getDb();
    const { ids } = data;
    const managerOf = async (code: keyof typeof ids) =>
      (await db.salesStaff.findUniqueOrThrow({ where: { id: ids[code] } }))
        .managerId;

    expect(await managerOf("BOSS")).toBeNull();
    expect(await managerOf("M1")).toBe(ids.BOSS);
    expect(await managerOf("M2")).toBeNull();
    expect(await managerOf("S1")).toBe(ids.M1);
    expect(await managerOf("S2")).toBe(ids.M1);
    expect(await managerOf("S3")).toBe(ids.M2);
    expect(await managerOf("ADM")).toBeNull();
    expect(await managerOf("X1")).toBe(ids.M1);

    const flags = await db.salesStaff.findMany({
      where: { OR: [{ isAdmin: true }, { isActive: false }] },
      orderBy: { employeeCode: "asc" },
    });
    expect(flags.map((s) => [s.employeeCode, s.isAdmin, s.isActive])).toEqual([
      ["ADM", true, true],
      ["X1", false, false],
    ]);
  });

  it("メールアドレスは小文字の記号で、パスワードは全員共通", async () => {
    const db = await getDb();
    const staff = await db.salesStaff.findMany();

    expect(staff.map((s) => s.email).sort()).toEqual([
      "adm@example.com",
      "boss@example.com",
      "m1@example.com",
      "m2@example.com",
      "s1@example.com",
      "s2@example.com",
      "s3@example.com",
      "x1@example.com",
    ]);
    expect(new Set(staff.map((s) => s.passwordHash)).size).toBe(1);
  });

  it("顧客4件。CX だけ無効", async () => {
    const db = await getDb();
    const customers = await db.customer.findMany({
      orderBy: { customerCode: "asc" },
    });

    expect(customers.map((c) => [c.customerCode, c.isActive])).toEqual([
      ["C1", true],
      ["C2", true],
      ["C3", true],
      ["CX", false],
    ]);
  });

  it("日報3件。作成者と報告日が 2.3 のとおり", async () => {
    const db = await getDb();
    const { ids, today } = data;
    const reports = await db.dailyReport.findMany({ orderBy: { id: "asc" } });

    expect(today).toBe("2026-12-15");
    expect(reports.map((r) => [r.id, r.salesStaffId, r.reportDate])).toEqual([
      [ids.R1, ids.S1, addDays(today, -1)],
      [ids.R2, ids.S1, addDays(today, -2)],
      [ids.R3, ids.S3, addDays(today, -1)],
    ]);
  });

  it("R1 は訪問が C1、CX の順で、Problem と Plan がある。R2、R3 は訪問1件", async () => {
    const db = await getDb();
    const { ids } = data;
    const visitsOf = async (reportId: number) =>
      db.visitRecord.findMany({
        where: { reportId },
        orderBy: { displayOrder: "asc" },
      });

    const r1 = await db.dailyReport.findUniqueOrThrow({
      where: { id: ids.R1 },
    });
    expect(r1.problem).toBeTruthy();
    expect(r1.plan).toBeTruthy();
    expect((await visitsOf(ids.R1)).map((v) => v.customerId)).toEqual([
      ids.C1,
      ids.CX,
    ]);
    expect((await visitsOf(ids.R2)).map((v) => v.customerId)).toEqual([ids.C1]);
    expect((await visitsOf(ids.R3)).map((v) => v.customerId)).toEqual([ids.C2]);
  });

  it("resetData で全テーブルが空になり、もう一度作り直せる", async () => {
    const db = await getDb();
    await resetData(db);

    expect(await db.salesStaff.count()).toBe(0);
    expect(await db.customer.count()).toBe(0);
    expect(await db.dailyReport.count()).toBe(0);
    expect(await db.visitRecord.count()).toBe(0);

    const again = await seedTestData(db, { today: NOW });
    expect(await db.salesStaff.count()).toBe(8);
    expect(Object.keys(again.ids)).toHaveLength(15);
  });
});
