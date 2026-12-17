import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api/errors";
import { parseId } from "@/lib/api/id";

describe("parseId", () => {
  it("1以上の整数の文字列を number にする", () => {
    expect(parseId("1")).toBe(1);
    expect(parseId("42")).toBe(42);
    expect(parseId("2147483647")).toBe(2147483647);
  });

  it.each([
    ["非整数", "abc"],
    ["0", "0"],
    ["負の数", "-1"],
    ["小数", "1.5"],
    ["指数表記", "1e3"],
    ["空文字", ""],
    ["前後に空白", " 1"],
    ["先頭が0", "01"],
    ["上限超え", "2147483648"],
    ["桁あふれ", "99999999999999999999"],
  ])("%s（%j）は422 VALIDATION_ERROR", (_name, value) => {
    expect(() => parseId(value)).toThrow(ApiError);
    try {
      parseId(value);
    } catch (error) {
      expect((error as ApiError).code).toBe("VALIDATION_ERROR");
    }
  });
});
