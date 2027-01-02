import { expect, it } from "vitest";
import {
  builtinFieldIds,
  configurationIssues,
  configurationSchema,
  legacyConfiguration,
  newCustomField,
  newTaskForm,
  SUMMARY_FIELD_ID,
  taskFieldIds,
  TITLE_FIELD_ID,
} from "@colen/shared";
import { migrateWorkflows } from "../src/database/migrate-workflows";

const { types, forms, statuses } = legacyConfiguration();
const rest = { statuses, fields: [] };
const builtinRows = taskFieldIds.map((id) => ({ kind: "row", fieldIds: [id] }));
const { workflow, ...sharedType } = types[0];

function convert(old: unknown) {
  const result = migrateWorkflows({
    projectConfigurations: [{ draft: old, revisions: [{ config: old }] }],
  });
  const data = result.data as { projectConfigurations: { draft: unknown }[] };
  expect(result.changed).toBe(2);
  expect(migrateWorkflows(result.data).changed).toBe(0);
  const migrated = configurationSchema.parse(data.projectConfigurations[0].draft);
  expect(configurationIssues(migrated)).toEqual([]);
  return migrated;
}

it("gives every type its own copy of the workflow the project shared", () => {
  const positions = { ...workflow.positions };
  delete positions.DONE;
  const migrated = convert({
    ...rest,
    forms,
    types: [sharedType, { id: "bug", name: "Bug" }],
    workflow: { ...workflow, positions },
  });
  expect(migrated.types.map((type) => type.id)).toEqual(["task", "bug"]);
  for (const type of migrated.types) {
    expect(type.workflow.transitions).toEqual(workflow.transitions);
    // Every status was part of the shared workflow, also without a saved position.
    expect(Object.keys(type.workflow.positions).sort()).toEqual(
      rest.statuses.map((status) => status.id).sort(),
    );
  }
});

it("keeps workflows that already belong to a type", () => {
  const first = {
    ...sharedType,
    form: [],
    workflow: { ...workflow, statusIds: rest.statuses.map((status) => status.id) },
  };
  const second = { ...first, id: "bug", name: "Bug", workflow: { ...first.workflow, transitions: [] } };
  const migrated = convert({ ...rest, types: [first, second] });
  expect(migrated.types[0].workflow).toEqual(workflow);
  expect(migrated.types[1].workflow.transitions).toEqual([]);
});

it("turns the single form of each type into a form with system fields", () => {
  const field = {
    type: "text", options: [], defaultValue: null, required: false,
    readOnly: false, visibleWhen: null, requiredWhen: null,
  };
  const old = {
    ...rest,
    workflow,
    fields: ["a", "b", "c"].map((id) => ({ ...field, id, name: id })),
    types: [
      {
        ...sharedType,
        form: [
          { id: "unnamed", name: "", rows: [["a", "b"]] },
          { id: "named", name: "Details", rows: [["c"]] },
        ],
      },
      { id: "bug", name: "Bug", form: [] },
    ],
  };
  const result = migrateWorkflows({
    projectConfigurations: [{ draft: null, revisions: [{ config: old }] }],
  });
  const data = result.data as {
    projectConfigurations: { revisions: { config: unknown }[] }[];
  };
  const migrated = configurationSchema.parse(data.projectConfigurations[0].revisions[0].config);
  expect(configurationIssues(migrated)).toEqual([]);
  expect(migrated.forms).toHaveLength(1);
  expect(migrated.forms[0]).toMatchObject({ id: "task", typeId: "task", name: "Task" });
  expect(migrated.forms[0].layout).toEqual([
    { kind: "row", fieldIds: [TITLE_FIELD_ID] },
    { kind: "row", fieldIds: [SUMMARY_FIELD_ID] },
    { kind: "row", fieldIds: ["a", "b"] },
    { kind: "group", id: "named", name: "Details", rows: [["c"]] },
    ...builtinRows,
  ]);
});

it("adds the built-in fields and turns a rule on a select into a condition", () => {
  const form = newTaskForm("report", "Report", "task");
  const settings = { title: "", subtitle: "", required: false, defaultValue: null, readOnly: false };
  const isHigh = { fieldId: "severity", operator: "eq", value: "high" };
  const migrated = convert({
    ...rest,
    types,
    fields: [
      newCustomField("severity", "Severity", "select", ["low", "high"]),
      newCustomField("cause", "Cause", "text"), newCustomField("plan", "Plan", "text"),
    ],
    forms: [{
      id: form.id, name: form.name, typeId: form.typeId,
      fields: [
        ...form.fields.map((field) => ({ ...field, visibleWhen: null, requiredWhen: null })),
        { ...settings, fieldId: "severity", visibleWhen: null, requiredWhen: null },
        { ...settings, fieldId: "cause", visibleWhen: { mode: "and", rules: [isHigh] }, requiredWhen: null },
        // Comparing text has no matching condition, so the field always shows.
        { ...settings, fieldId: "plan", visibleWhen: { ...isHigh, fieldId: "cause" }, requiredWhen: isHigh },
      ],
      layout: [
        ...form.layout, { kind: "row", fieldIds: ["severity"] },
        { kind: "group", id: "g", name: "Details", rows: [["cause"], ["plan"]] },
      ],
    }],
  });
  expect(migrated.fields.slice(0, 4).map((field) => field.id)).toEqual(builtinFieldIds);
  expect(migrated.forms[0].layout.slice(2)).toEqual([
    { kind: "row", fieldIds: ["severity"] },
    { kind: "group", id: "g", name: "Details", rows: [["plan"]] },
    ...builtinRows,
  ]);
  expect(migrated.forms[0].conditions).toMatchObject([
    { fieldId: "severity", options: ["high"], layout: [{ kind: "row", fieldIds: ["cause"] }] },
  ]);
});
