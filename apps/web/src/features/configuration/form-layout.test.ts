import { describe, expect, it } from "vitest";
import { moveFormField, removeFormField, type FormLayout } from "./form-layout";

const layout: FormLayout = [
  { id: "first", name: "First", rows: [["a", "b"], ["c"]] },
  { id: "second", name: "Second", rows: [["d"]] },
];

describe("form layout", () => {
  it("moves a field between columns without duplicating it", () => {
    const next = moveFormField(layout, "b", { groupId: "first", rowIndex: 0, columnIndex: 0 });
    expect(next[0].rows).toEqual([["b", "a"], ["c"]]);
    expect(layout[0].rows).toEqual([["a", "b"], ["c"]]);
  });

  it("moves a field across groups and removes the empty source row", () => {
    const next = moveFormField(layout, "c", { groupId: "second", rowIndex: 0, columnIndex: 1 });
    expect(next[0].rows).toEqual([["a", "b"]]);
    expect(next[1].rows).toEqual([["d", "c"]]);
  });

  it("creates a row and removes fields without leaving empty rows", () => {
    const next = moveFormField(layout, "new", { groupId: "first", rowIndex: 1 });
    expect(next[0].rows).toEqual([["a", "b"], ["new"], ["c"]]);
    expect(removeFormField(next, "c")[0].rows).toEqual([["a", "b"], ["new"]]);
  });

  it("keeps the original layout when a row is full", () => {
    const full = [{ id: "group", name: "", rows: [["a", "b", "c", "d"]] }];
    expect(moveFormField(full, "new", { groupId: "group", rowIndex: 0, columnIndex: 2 })).toBe(full);
  });
});
