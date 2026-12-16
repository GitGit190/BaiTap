import { it, expect } from "vitest";
import { changes, visibleStatus, distance } from "./changes";
const move = (id: string) =>
  changes.actions.begin({ id, requestId: id, status: "DONE" });
it("U22 shares the pending status across list and board copies", () => {
  const pending = changes.reducer(undefined, move("a"));
  for (const status of ["TODO", "IN_PROGRESS"] as const)
    expect(visibleStatus({ id: "a", status }, pending)).toBe("DONE");
});
it("U23 rolls back only the rejected card", () => {
  const state = ["a", "b", "c"]
    .map(move)
    .reduce(changes.reducer, changes.getInitialState());
  const after = changes.reducer(
    state,
    changes.actions.finish({ id: "b", requestId: "b" }),
  );
  expect(
    ["a", "b", "c"].map((id) => visibleStatus({ id, status: "TODO" }, after)),
  ).toEqual(["DONE", "TODO", "DONE"]);
});
it("U24 counts planned sprints by order, ignoring position gaps", () => {
  expect(
    distance(
      [
        { id: "a", state: "ACTIVE", position: 0 },
        { id: "c", state: "PLANNED", position: 30 },
        { id: "b", state: "PLANNED", position: 10 },
      ],
      "c",
    ),
  ).toBe(2);
});
