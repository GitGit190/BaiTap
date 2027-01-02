import { expect, it } from "vitest";
import { nextSort, parseFilter } from "./custom-list";

it("reads filter values from the URL", () => {
  expect(parseFilter('["high"]')).toBe("high");
  expect(parseFilter("3")).toBe(3);
  expect(parseFilter("false")).toBe(false);
  expect(parseFilter("{broken")).toBeNull();
  expect(parseFilter()).toBeNull();
});

it("cycles the sort order of a column", () => {
  const first = nextSort({}, "a");
  expect(first).toEqual({ sortFieldId: "a", sortDirection: "asc" });
  const second = nextSort(first, "a");
  expect(second.sortDirection).toBe("desc");
  expect(nextSort(second, "a")).toEqual({ sortFieldId: "", sortDirection: "" });
  expect(nextSort(second, "b")).toEqual({ sortFieldId: "b", sortDirection: "asc" });
});
