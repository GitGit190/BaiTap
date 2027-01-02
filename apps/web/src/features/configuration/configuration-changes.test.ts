import { expect, it } from "vitest";
import { legacyConfiguration, withoutStatus } from "@colen/shared";
import { configurationChanges } from "./configuration-changes";

it("lists what a draft adds, changes and removes", () => {
  const active = legacyConfiguration();
  expect(configurationChanges(active, structuredClone(active))).toEqual([]);
  const draft = structuredClone(active);
  draft.types[0].workflow = withoutStatus(draft.types[0].workflow, "IN_REVIEW");
  draft.types.push({ ...structuredClone(active.types[0]), id: "bug", name: "Bug" });
  draft.statuses = draft.statuses.filter((status) => status.id !== "IN_REVIEW");
  draft.statuses[0].name = "Queued";
  expect(configurationChanges(active, draft)).toEqual([
    { section: "workflow", action: "changed", name: "Task" },
    { section: "types", action: "added", name: "Bug" },
    { section: "statuses", action: "changed", name: "Queued" },
    { section: "statuses", action: "removed", name: "In Review" },
  ]);
});
