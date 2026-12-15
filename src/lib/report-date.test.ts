import { describe, expect, it } from "vitest";
import { addDays, isValidReportDate, toJapanDate } from "@/lib/report-date";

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

describe("addDays", () => {
  it.each([
    ["2026-12-15", -1, "2026-12-14"],
    ["2026-12-15", -2, "2026-12-13"],
    ["2026-12-31", 1, "2027-01-01"],
    ["2026-03-01", -1, "2026-02-28"],
    ["2028-03-01", -1, "2028-02-29"],
  ])("%s に %i 日を足すと %s", (date, days, expected) => {
    expect(addDays(date, days)).toBe(expected);
  });
});
