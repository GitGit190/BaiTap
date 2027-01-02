import { expect, it } from "vitest";
import { normalizeSearchText } from "./searchText";

it("folds case and Vietnamese diacritics for search", () => {
  expect(normalizeSearchText("Đức Nguyễn")).toBe("duc nguyen");
  expect(normalizeSearchText("WEB")).toBe("web");
});
