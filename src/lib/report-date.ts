// 日付の判定は日本時間で行う（doc/API_SCHEME.md 1.1）

const japanDateFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Tokyo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** 日本時間の日付を YYYY-MM-DD で返す */
export function toJapanDate(now: Date): string {
  return japanDateFormat.format(now);
}

/** 報告日として使えるか。実在する YYYY-MM-DD で、未来日でないこと */
export function isValidReportDate(
  value: string,
  now: Date = new Date(),
): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  // 2月30日のような日付は、別の日に繰り上がるので一致しない
  if (parsed.toISOString().slice(0, 10) !== value) return false;

  return value <= toJapanDate(now);
}

/** YYYY-MM-DD に日数を足す（引くときは負の数）。日本時間かどうかに関係しない暦の計算 */
export function addDays(date: string, days: number): string {
  const result = new Date(`${date}T00:00:00Z`);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}
