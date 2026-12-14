// テストファイルごとに、マイグレーションを適用した空のSQLiteを用意する
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { afterAll } from "vitest";
import { getDb } from "@/lib/db";

const directory = mkdtempSync(join(tmpdir(), "daily-report-test-"));
const file = join(directory, "test.db");

const sqlite = new Database(file);
const migrations = join(process.cwd(), "prisma", "migrations");
for (const entry of readdirSync(migrations, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .sort((a, b) => a.name.localeCompare(b.name))) {
  sqlite.exec(
    readFileSync(join(migrations, entry.name, "migration.sql"), "utf8"),
  );
}
sqlite.close();

process.env.DATABASE_URL = `file:${file}`;

afterAll(async () => {
  await (await getDb()).$disconnect();
  rmSync(directory, { recursive: true, force: true });
});
