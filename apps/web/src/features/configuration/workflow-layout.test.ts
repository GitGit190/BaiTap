import { expect, it } from "vitest";
import { legacyConfiguration, withoutStatus } from "@colen/shared";
import {
  addWorkflowStatus, arrangeWorkflow, canConnect, connectStatuses, transitionCurve,
} from "./workflow-layout";

const config = legacyConfiguration();
const { workflow } = config.types[0];

it("arranges only the statuses of the workflow without overlaps", () => {
  const { positions } = arrangeWorkflow(withoutStatus(workflow, "IN_REVIEW"), config.statuses);
  expect(Object.keys(positions)).toEqual(["TODO", "IN_PROGRESS", "DONE"]);
  expect(new Set(Object.values(positions).map(({ x, y }) => x + ":" + y)).size).toBe(3);
  expect(positions.TODO.x).toBeLessThan(positions.DONE.x);
});

it("adds statuses and connects each pair once", () => {
  const without = withoutStatus(workflow, "DONE");
  const added = addWorkflowStatus(without, "DONE");
  expect(added.positions.DONE.y).toBeGreaterThan(added.positions.TODO.y);
  const connected = connectStatuses(added, "new", "TODO", "DONE");
  expect(connected.transitions.at(-1)).toMatchObject({ id: "new", from: "TODO", to: "DONE" });
  expect(canConnect(connected, "TODO", "DONE")).toBe(false);
  expect(canConnect(connected, "DONE", "TODO")).toBe(true);
  expect(canConnect(connected, "TODO", "TODO")).toBe(false);
});

it("keeps a transition and the one back apart", () => {
  const left = { x: 0, y: 0, width: 100, height: 40 };
  const right = { x: 220, y: 0, width: 100, height: 40 };
  const there = transitionCurve(left, right, true), back = transitionCurve(right, left, true);
  expect(there.label.y).toBeLessThan(20);
  expect(back.label.y).toBeGreaterThan(20);
  expect(transitionCurve(left, { ...right, x: 300 }, false).label.y).toBe(20);
});
