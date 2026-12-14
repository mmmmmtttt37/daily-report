import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "@/generated/prisma/client";

// 開発サーバーの再読み込みで接続が増えないように、globalThisに保持する
const globalForDb = globalThis as unknown as { db?: Promise<PrismaClient> };

async function createDb(): Promise<PrismaClient> {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL が設定されていません");

  const client = new PrismaClient({
    adapter: new PrismaBetterSqlite3({ url }),
  });
  // 同時アクセスに備えてWALモードにする
  await client.$queryRawUnsafe("PRAGMA journal_mode=WAL");
  return client;
}

export function getDb(): Promise<PrismaClient> {
  globalForDb.db ??= createDb();
  return globalForDb.db;
}
