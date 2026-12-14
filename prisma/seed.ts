// 開発用の管理者を1人登録する。パスワードは環境変数で指定し、コードに書かない。
import "dotenv/config";
import { getDb } from "../src/lib/db";
import { hashPassword } from "../src/lib/password";

async function main() {
  const email = process.env.SEED_ADMIN_EMAIL ?? "admin@example.com";
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!password || password.length < 8) {
    throw new Error("SEED_ADMIN_PASSWORD を8文字以上で指定してください");
  }

  const db = await getDb();
  // すでに登録されている場合は、何も変えない
  await db.salesStaff.upsert({
    where: { email },
    update: {},
    create: {
      employeeCode: "ADMIN",
      name: "管理者",
      email,
      passwordHash: await hashPassword(password),
      isAdmin: true,
    },
  });
  console.log(`管理者を確認しました: ${email}`);
  await db.$disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
