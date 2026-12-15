// doc/TEST_DEFINITION.md 2章のテストデータ。Vitest と Playwright の両方で使う
//
// 使い方:
//   - データを読むだけのテスト: beforeAll で seedTestData(db) を呼ぶ
//   - データを変えるテスト: beforeEach で resetData(db) → seedTestData(db) を呼ぶ
//   seedTestData は空のDBを前提にする。呼ぶ前に、前のデータが残っていないこと
//   返り値の ids で、記号からIDを引く（ids.S1、ids.R1）。D は返り値の today
import type { PrismaClient } from "@/generated/prisma/client";
import { hashPassword } from "@/lib/password";
import { addDays, toJapanDate } from "@/lib/report-date";

/** 全員共通のパスワード */
export const TEST_PASSWORD = "password-for-test";

export type StaffCode =
  "BOSS" | "M1" | "M2" | "S1" | "S2" | "S3" | "ADM" | "X1";

type StaffSpec = {
  manager?: StaffCode;
  isAdmin?: boolean;
  isActive?: boolean;
};

// 2.1 営業。上長が先に作られるように、上から順に並べる
const STAFF = {
  BOSS: {},
  M1: { manager: "BOSS" },
  M2: {},
  S1: { manager: "M1" },
  S2: { manager: "M1" },
  S3: { manager: "M2" },
  ADM: { isAdmin: true },
  X1: { manager: "M1", isActive: false },
} as const satisfies Record<StaffCode, StaffSpec>;

// 2.2 顧客
const CUSTOMERS = {
  C1: { isActive: true },
  C2: { isActive: true },
  C3: { isActive: true },
  CX: { isActive: false },
} as const;

export type CustomerCode = keyof typeof CUSTOMERS;
export type ReportCode = "R1" | "R2" | "R3";

export type TestData = {
  ids: Record<StaffCode | CustomerCode | ReportCode, number>;
  /** D（日本時間の今日）。YYYY-MM-DD */
  today: string;
};

// argon2 は遅いので、1回だけ計算して使い回す
let passwordHash: Promise<string> | undefined;

export async function seedTestData(
  db: PrismaClient,
  { today = new Date() }: { today?: Date } = {},
): Promise<TestData> {
  const d = toJapanDate(today);
  passwordHash ??= hashPassword(TEST_PASSWORD);
  const hash = await passwordHash;

  const ids: Record<string, number> = {};

  for (const [code, spec] of Object.entries(STAFF) as [
    StaffCode,
    StaffSpec,
  ][]) {
    const staff = await db.salesStaff.create({
      data: {
        // 社員番号は記号と同じにする。社員番号順のテストが、記号の順になる
        employeeCode: code,
        name: code,
        email: `${code.toLowerCase()}@example.com`,
        passwordHash: hash,
        managerId: spec.manager ? ids[spec.manager] : null,
        isAdmin: spec.isAdmin ?? false,
        isActive: spec.isActive ?? true,
      },
    });
    ids[code] = staff.id;
  }

  for (const [code, spec] of Object.entries(CUSTOMERS)) {
    const customer = await db.customer.create({
      data: {
        customerCode: code,
        companyName: `${code}株式会社`,
        isActive: spec.isActive,
      },
    });
    ids[code] = customer.id;
  }

  const createReport = async (
    code: ReportCode,
    staff: StaffCode,
    reportDate: string,
    customers: CustomerCode[],
    text?: { problem: string; plan: string },
  ) => {
    const report = await db.dailyReport.create({
      data: {
        salesStaffId: ids[staff],
        reportDate,
        problem: text?.problem,
        plan: text?.plan,
        visits: {
          create: customers.map((customer, index) => ({
            customerId: ids[customer],
            content: `${code}の訪問${index + 1}`,
            displayOrder: index + 1,
          })),
        },
      },
    });
    ids[code] = report.id;
  };

  // 2.3 日報
  await createReport("R1", "S1", addDays(d, -1), ["C1", "CX"], {
    problem: "R1の課題",
    plan: "R1の明日やること",
  });
  await createReport("R2", "S1", addDays(d, -2), ["C1"]);
  await createReport("R3", "S3", addDays(d, -1), ["C2"]);

  return { ids: ids as TestData["ids"], today: d };
}

/** 全テーブルを、外部キーの順に空にする */
export async function resetData(db: PrismaClient) {
  await db.session.deleteMany();
  await db.comment.deleteMany();
  await db.visitRecord.deleteMany();
  await db.dailyReport.deleteMany();
  await db.customer.deleteMany();
  // 上長の参照が残っていると、一度に消せない
  await db.salesStaff.updateMany({ data: { managerId: null } });
  await db.salesStaff.deleteMany();
}
