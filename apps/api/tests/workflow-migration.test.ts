import { expect, it } from "vitest";
import { configurationSchema, legacyConfiguration } from "@colen/shared";
import { migrateWorkflows } from "../src/database/migrate-workflows";

it("moves type workflows to the project and merges transitions", () => {
  const config = legacyConfiguration();
  const { workflow, ...rest } = config;
  const first = {
    ...rest.types[0],
    workflow: { ...workflow, statusIds: config.statuses.map((status) => status.id) },
  };
  const second = {
    ...first,
    id: "bug",
    name: "Bug",
    workflow: { ...first.workflow, transitions: [] },
  };
  const old = { ...rest, types: [first, second] };
  const result = migrateWorkflows({
    projectConfigurations: [{ draft: old, revisions: [{ config: old }] }],
  });
  const data = result.data as {
    projectConfigurations: { draft: unknown; revisions: { config: unknown }[] }[];
  };
  const migrated = configurationSchema.parse(data.projectConfigurations[0].draft);
  expect(result.changed).toBe(2);
  expect(result.conflicts).toBe(0);
  expect(migrated.types.every((type) => !("workflow" in type))).toBe(true);
  expect(migrated.workflow.transitions).toEqual(workflow.transitions);
  expect(migrateWorkflows(result.data).changed).toBe(0);
});
