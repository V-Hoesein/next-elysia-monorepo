import { describe, expect, test } from "bun:test";
import { createQueryClient } from "../src/lib/query/client";

describe("query defaults", () => {
  test("does not retry mutations", () => {
    expect(createQueryClient().getDefaultOptions().mutations?.retry).toBe(false);
  });
  test("does not retry failures during server rendering", () => {
    const retry = createQueryClient().getDefaultOptions().queries?.retry;
    expect(typeof retry).toBe("function");
    if (typeof retry !== "function") throw new Error("Expected retry function");
    expect(retry(0, Object.assign(new Error("unavailable"), { status: 503 }))).toBe(false);
  });
});
