import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { ApiError } from "@/lib/api/errors";
import { formatFieldPath, readBody } from "@/lib/api/body";

describe("formatFieldPath", () => {
  it.each([
    [["email"], "email"],
    [["visits", 1, "content"], "visits[1].content"],
    [["a", "b"], "a.b"],
    [["visits", 0], "visits[0]"],
    [["matrix", 0, 1], "matrix[0][1]"],
    [[], ""],
  ])("%j → %s", (path, expected) => {
    expect(formatFieldPath(path)).toBe(expected);
  });
});

describe("TC-RPT-19 readBody の details[].field（該当行を visits[1].content で示す）", () => {
  const schema = z.object({
    email: z.string().min(1, "必須です"),
    visits: z.array(z.object({ content: z.string().min(1, "必須です") })),
  });

  async function detailsOf(body: unknown) {
    const request = new NextRequest("https://example.test/api/v1/x", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    try {
      await readBody(request, schema);
    } catch (error) {
      return (error as ApiError).details;
    }
    throw new Error("エラーにならなかった");
  }

  it("2行目の誤りは visits[1].content で返る", async () => {
    const details = await detailsOf({
      email: "a@example.com",
      visits: [{ content: "ok" }, { content: "" }],
    });
    expect(details).toEqual([
      { field: "visits[1].content", message: "必須です" },
    ]);
  });

  it("配列でない項目は email のように返る", async () => {
    const details = await detailsOf({ email: "", visits: [] });
    expect(details).toEqual([{ field: "email", message: "必須です" }]);
  });
});
