import { describe, expect, it } from "vitest";
import {
  activeRequiredIds,
  configurationIssues,
  evaluateRule,
  hiddenFieldIds,
  removeInvalidConditions,
  ASSIGNEE_FIELD_ID,
  ATTACHMENT_FIELD_ID,
  DUE_DATE_FIELD_ID,
  PRIORITY_FIELD_ID,
  fieldAccepts,
  fieldOnAnyForm,
  fieldOnForm,
  formDefaults,
  legacyConfiguration,
  validateFieldValues,
  validateSubmission,
  lockedFieldIds,
  removeInvalidDefaults,
  customFieldIds,
  newFormField,
  newTaskForm,
  taskForm,
  transitionForm,
  SUMMARY_FIELD_ID,
  TITLE_FIELD_ID,
  taskTypeSchema,
  type CustomField,
} from "./task-configuration";

const field: CustomField = {
  id: "severity",
  name: "Severity",
  type: "select",
  options: ["low", "high"],
  defaultValue: null,
  required: false,
  readOnly: false,
  visibleWhen: null,
  requiredWhen: null,
};
function formWith(...ids: string[]) {
  const form = newTaskForm("form", "Form", "task");
  form.fields.push(...ids.map(newFormField));
  form.layout.push(...ids.map((id) => ({ kind: "row" as const, fieldIds: [id] })));
  return form;
}
describe("task configuration", () => {
  it("accepts optional task type appearance and rejects invalid colors", () => {
    const type = legacyConfiguration().types[0];
    expect(taskTypeSchema.safeParse(type).success).toBe(true);
    expect(taskTypeSchema.safeParse({ ...type, icon: "plan" }).success).toBe(
      true,
    );
    expect(taskTypeSchema.safeParse({ ...type, icon: "bug" }).success).toBe(
      true,
    );
    expect(
      taskTypeSchema.safeParse({ ...type, icon: "fileText", color: "#aabbcc" })
        .success,
    ).toBe(true);
    expect(taskTypeSchema.safeParse({ ...type, color: "red" }).success).toBe(
      false,
    );
    expect(taskTypeSchema.safeParse({ ...type, icon: "unknown" }).success).toBe(
      false,
    );
  });
  it("evaluates nested AND and OR conditions", () => {
    const rule = {
      mode: "and" as const,
      rules: [
        { fieldId: "severity", operator: "eq" as const, value: "high" },
        {
          mode: "or" as const,
          rules: [
            { fieldId: "tags", operator: "contains" as const, value: "urgent" },
            { fieldId: "count", operator: "empty" as const, value: null },
          ],
        },
      ],
    };
    expect(
      evaluateRule(rule, { severity: "high", tags: ["urgent"], count: 2 }),
    ).toBe(true);
    expect(evaluateRule(rule, { severity: "low", tags: ["urgent"] })).toBe(
      false,
    );
    // A checkbox nobody touched is not ticked.
    expect(evaluateRule({ fieldId: "a", operator: "eq", value: false }, {})).toBe(true);
  });
  it("validates typed options, dates and numbers", () => {
    expect(fieldAccepts(field, "high")).toBe(true);
    expect(fieldAccepts(field, "unknown")).toBe(false);
    expect(fieldAccepts({ ...field, type: "date" }, "2026-02-30")).toBe(false);
    expect(fieldAccepts({ ...field, type: "number" }, "12")).toBe(false);
    expect(
      fieldAccepts({ ...field, type: "multiSelect" }, ["low", "low"]),
    ).toBe(false);
  });
  it("checks required fields per form instead of per field", () => {
    const config = legacyConfiguration();
    config.fields = [
      { ...field, required: true },
      { ...field, id: "flag", type: "checkbox" },
    ];
    const form = formWith("severity", "flag");
    expect(validateFieldValues(config, form, { severity: "any" })).toEqual({});
    form.fields.find((item) => item.fieldId === "severity")!.options = ["low", "high"];
    expect(formDefaults(form)).toEqual({ severity: null, flag: null });
    const input = { title: "Title", summary: "Summary", values: {} };
    expect(validateSubmission(config, form, input)).toEqual({});
    // The summary stays required on forms saved while it was still optional.
    form.fields.find((item) => item.fieldId === SUMMARY_FIELD_ID)!.required = false;
    expect(validateSubmission(config, form, { ...input, summary: " " }))
      .toEqual({ [SUMMARY_FIELD_ID]: "REQUIRED_FIELD" });
    for (const item of form.fields) item.required = true;
    expect(validateSubmission(config, form, { title: " ", summary: null, values: { flag: false } })).toEqual({
      [TITLE_FIELD_ID]: "REQUIRED_FIELD",
      [SUMMARY_FIELD_ID]: "REQUIRED_FIELD",
      severity: "REQUIRED_FIELD",
      flag: "REQUIRED_FIELD",
    });
    expect(validateSubmission(config, form, {
      title: "Title", summary: "Summary", values: { severity: "low", flag: true },
    })).toEqual({});
    expect(validateFieldValues(config, form, { severity: null }, ["severity"]))
      .toEqual({ severity: "REQUIRED_FIELD" });
    expect(validateFieldValues(config, form, { other: "x" })).toEqual({ other: "UNKNOWN_FIELD" });
  });
  it("prefills defaults, protects read-only values and drops defaults that stop fitting", () => {
    const config = legacyConfiguration();
    config.fields = [field, { ...field, id: "files", type: "attachment" }];
    const form = formWith("severity", "files");
    config.forms = [form];
    const severity = form.fields.find((item) => item.fieldId === "severity")!;
    severity.options = ["low", "high"];
    severity.readOnly = true;
    expect(configurationIssues(config)).toEqual(["INVALID_DEFAULT"]);
    severity.defaultValue = "high";
    expect(configurationIssues(config)).toEqual([]);
    expect(formDefaults(form)).toEqual({ severity: "high", files: null });
    const input = { title: "Title", summary: "Summary" };
    expect(validateSubmission(config, form, { ...input, values: formDefaults(form) })).toEqual({});
    expect(validateSubmission(config, form, { ...input, values: { severity: "low" } }))
      .toEqual({ severity: "READ_ONLY_FIELD" });
    expect(lockedFieldIds(config, form, {}, ["severity"])).toEqual([]);
    expect(lockedFieldIds(config, form, { severity: "high" }, ["severity"])).toEqual(["severity"]);
    expect(lockedFieldIds(config, form, { severity: "gone" })).toEqual([]);
    const files = form.fields.find((item) => item.fieldId === "files")!;
    files.defaultValue = ["file"];
    severity.options = ["low"];
    removeInvalidDefaults(config);
    expect(severity).toMatchObject({ defaultValue: null, readOnly: false });
    expect(files.defaultValue).toBeNull();
  });
  it("keeps the options of a field separate on every form", () => {
    const config = legacyConfiguration();
    config.fields = [field];
    const old = formWith("severity"), bug = formWith("severity"), other = formWith("severity");
    const options = (form: typeof old, list?: string[]) => {
      form.fields.find((item) => item.fieldId === "severity")!.options = list;
    };
    options(old, undefined);
    options(bug, ["blocker"]);
    options(other, ["minor", "low"]);
    config.forms = [old, { ...bug, id: "bug" }, { ...other, id: "other" }];
    expect(configurationIssues(config)).toEqual([]);
    // A form saved before the split still offers the options of the field.
    expect(validateFieldValues(config, old, { severity: "high" })).toEqual({});
    expect(validateFieldValues(config, bug, { severity: "blocker" })).toEqual({});
    expect(validateFieldValues(config, bug, { severity: "high" })).toEqual({ severity: "INVALID_VALUE" });
    expect(fieldOnAnyForm(config, field).options).toEqual(["low", "high", "blocker", "minor"]);
    const empty = formWith();
    expect(fieldOnForm(transitionForm(config, empty, ["severity"]), field).options)
      .toEqual(["low", "high", "blocker", "minor"]);
    options(other, ["low", "low"]);
    expect(configurationIssues(config)).toEqual(["INVALID_OPTIONS"]);
  });
  it("starts every form with a title and summary that cannot be removed", () => {
    const config = legacyConfiguration();
    const form = newTaskForm("form", "Form", "task");
    config.forms = [form, { ...form, id: "second" }];
    expect(configurationIssues(config)).toEqual([]);
    form.layout.pop();
    form.fields.pop();
    expect(configurationIssues(config)).toEqual(["MISSING_SYSTEM_FIELD"]);
  });
  it("resolves the chosen form and falls back to the first form of the type", () => {
    const config = legacyConfiguration();
    config.forms = [newTaskForm("a", "A", "task"), newTaskForm("b", "B", "task")];
    expect(taskForm(config, { typeId: "task", formId: "b" }).id).toBe("b");
    expect(taskForm(config, { typeId: "task", formId: "gone" }).id).toBe("a");
    expect(taskForm(config, { typeId: "bug", formId: "b" }).name).toBe("Default");
  });
  it("adds missing transition fields without changing the form", () => {
    const config = legacyConfiguration();
    const form = formWith("severity");
    expect(transitionForm(config, form, ["severity"])).toBe(form);
    expect(customFieldIds(transitionForm(config, form, ["severity", "extra"]))).toEqual(["severity", "extra"]);
  });
  it("allows new choice fields without predefined options", () => {
    const config = legacyConfiguration();
    config.fields = [{ ...field, options: [] }];
    expect(configurationIssues(config)).toEqual([]);
    expect(fieldAccepts(config.fields[0], "custom")).toBe(true);
    expect(fieldAccepts({ ...config.fields[0], type: "multiSelect" }, ["one", "two"])).toBe(true);
  });
  function withConditions() {
    const config = legacyConfiguration();
    config.fields = ["a", "b"].map((id) => ({ ...field, id, options: [] }));
    config.fields.push({ ...field, id: "c", type: "text", options: [] });
    const form = formWith("a", "b", "c");
    for (const item of form.fields.slice(2, 4)) item.options = ["yes", "no", "maybe"];
    form.fields[4].required = true;
    form.layout = form.layout.slice(0, 3);
    form.conditions = [
      { id: "first", fieldId: "a", options: ["yes", "maybe"], layout: [{ kind: "row", fieldIds: ["b"] }] },
      { id: "second", fieldId: "b", options: ["no"], layout: [{ kind: "group", id: "g", name: "", rows: [["c"]] }] },
    ];
    config.forms = [form];
    return { config, form };
  }
  it("shows conditional fields for any chosen option and hides what depends on them", () => {
    const { config, form } = withConditions();
    expect(configurationIssues(config)).toEqual([]);
    expect(customFieldIds(form)).toEqual(["a", "b", "c"]);
    expect(hiddenFieldIds(form, {})).toEqual(["b", "c"]);
    expect(hiddenFieldIds(form, { a: "maybe" })).toEqual(["c"]);
    expect(hiddenFieldIds(form, { a: "yes", b: "no" })).toEqual([]);
    expect(activeRequiredIds(form, { a: "yes", b: "no" })).toContain("c");
    // A hidden answer no longer counts.
    expect(hiddenFieldIds(form, { a: "no", b: "no" })).toEqual(["b", "c"]);
    expect(activeRequiredIds(form, { a: "no", b: "no" })).not.toContain("c");
    expect(hiddenFieldIds(form, { a: "no" }, ["c"])).toEqual(["b"]);
  });
  it("accepts conditions on select fields only and repairs the ones that stop fitting", () => {
    const { config, form } = withConditions();
    form.conditions[0].options = ["gone"];
    expect(configurationIssues(config)).toEqual(["INVALID_CONDITION"]);
    removeInvalidConditions(config);
    expect(config.forms[0].conditions[0].options).toEqual([]);
    expect(configurationIssues(config)).toEqual(["EMPTY_CONDITION"]);
    config.fields[0].type = "radio";
    expect(configurationIssues(config)).toContain("INVALID_CONDITION");
    removeInvalidConditions(config);
    expect(config.forms[0].conditions.map((item) => item.id)).toEqual(["second"]);
    expect(config.forms[0].layout[3]).toEqual({ kind: "row", fieldIds: ["b"] });
    expect(configurationIssues(config)).toEqual([]);
    // A condition cannot hold the field it depends on.
    const [second] = config.forms[0].conditions;
    config.forms[0].layout.pop();
    second.layout.push({ kind: "row", fieldIds: ["b"] });
    expect(configurationIssues(config)).toContain("INVALID_LAYOUT");
  });
  it("starts projects with built-in fields and keeps the priorities fixed", () => {
    const config = legacyConfiguration();
    expect(config.fields.map(({ id, type }) => [id, type])).toEqual([
      [PRIORITY_FIELD_ID, "select"], [ASSIGNEE_FIELD_ID, "userPicker"],
      [DUE_DATE_FIELD_ID, "date"], [ATTACHMENT_FIELD_ID, "attachment"],
    ]);
    const form = formWith(PRIORITY_FIELD_ID, DUE_DATE_FIELD_ID);
    form.fields[2].options = ["Other"];
    config.forms = [form];
    expect(configurationIssues(config)).toEqual([]);
    expect(formDefaults(form)).toEqual({ [PRIORITY_FIELD_ID]: "MEDIUM", [DUE_DATE_FIELD_ID]: null });
    expect(fieldOnForm(form, config.fields[0]).options)
      .toEqual(["HIGHEST", "HIGH", "MEDIUM", "LOW", "LOWEST"]);
    config.fields[2].type = "text";
    expect(configurationIssues(config)).toEqual(["BUILTIN_FIELD"]);
  });
  it("rejects dangling workflow and form references", () => {
    const config = legacyConfiguration();
    expect(configurationIssues(config)).toEqual([]);
    config.forms = [formWith("missing"), { ...formWith(), id: "other", typeId: "gone" }];
    config.types[0].workflow.initialStatusId = "missing";
    expect(configurationIssues(config)).toEqual(
      expect.arrayContaining(["INVALID_LAYOUT", "INVALID_WORKFLOW", "UNKNOWN_FORM_TYPE"]),
    );
  });
});
