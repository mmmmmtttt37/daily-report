import { describe, expect, it } from "vitest";
import { isValidReportDate, toJapanDate } from "@/lib/report-date";

// 日本時間 2026-12-13 12:00
const now = new Date("2026-12-13T03:00:00Z");

describe("toJapanDate", () => {
  it("日本時間の0時で日付が変わる", () => {
    expect(toJapanDate(new Date("2026-12-12T14:59:59Z"))).toBe("2026-12-12");
    expect(toJapanDate(new Date("2026-12-12T15:00:00Z"))).toBe("2026-12-13");
  });
});

describe("TC-RPT-20 report_date", () => {
  it.each(["2026-12-13", "2026-11-13"])("当日と過去日は使える: %s", (value) => {
    expect(isValidReportDate(value, now)).toBe(true);
  });

  it.each(["2026-12-14", ""])("未来日と未指定は使えない: %s", (value) => {
    expect(isValidReportDate(value, now)).toBe(false);
  });

  it.each(["2026-02-30", "2026-13-01", "2026/12/13"])(
    "日付でない値は使えない: %s",
    (value) => {
      expect(isValidReportDate(value, now)).toBe(false);
    },
  );
});
