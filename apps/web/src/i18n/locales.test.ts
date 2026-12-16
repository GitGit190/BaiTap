import { it, expect } from "vitest";
import { resolveLocale, resolveTheme } from "./locales";
it("U01 defaults to Vietnamese without a valid cookie", () => {
  expect(resolveLocale()).toBe("vi");
  expect(resolveLocale("x")).toBe("vi");
  expect(resolveLocale("en")).toBe("en");
  expect(resolveTheme()).toBe("light");
});
