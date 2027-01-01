import { describe, expect, it } from "vitest";
import {
  configurationIssues,
  evaluateRule,
  fieldAccepts,
  formDefaults,
  legacyConfiguration,
  validateFieldValues,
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
  it("uses field types and workflow requirements instead of field-specific behavior", () => {
    const config = legacyConfiguration();
    config.fields = [
      {
        ...field,
        required: true,
        visibleWhen: { fieldId: "flag", operator: "eq", value: true },
      },
      { ...field, id: "flag", type: "checkbox" },
    ];
    const type = config.types[0];
    type.form = [{ id: "group", name: "", rows: [["flag"], ["severity"]] }];
    expect(
      validateFieldValues(config, type, { flag: false, severity: null }),
    ).toEqual({});
    expect(
      validateFieldValues(config, type, { flag: true, severity: null }),
    ).toEqual({});
    expect(
      validateFieldValues(config, type, { flag: false, severity: null }, {}, ["severity"]),
    ).toEqual({ severity: "REQUIRED_FIELD" });
    config.fields[0].readOnly = true;
    expect(
      validateFieldValues(
        config,
        type,
        { flag: true, severity: "high" },
        { severity: "low" },
      ),
    ).toEqual({});
    config.fields[0].defaultValue = "low";
    expect(formDefaults(config, type)).toEqual({ severity: null, flag: null });
  });
  it("allows new choice fields without predefined options", () => {
    const config = legacyConfiguration();
    config.fields = [{ ...field, options: [] }];
    expect(configurationIssues(config)).toEqual([]);
    expect(fieldAccepts(config.fields[0], "custom")).toBe(true);
    expect(fieldAccepts({ ...config.fields[0], type: "multiSelect" }, ["one", "two"])).toBe(true);
  });
  it("rejects dangling workflow and form references", () => {
    const config = legacyConfiguration();
    expect(configurationIssues(config)).toEqual([]);
    config.types[0].form = [{ id: "group", name: "", rows: [["missing"]] }];
    config.workflow.initialStatusId = "missing";
    expect(configurationIssues(config)).toEqual(
      expect.arrayContaining(["INVALID_LAYOUT", "INVALID_WORKFLOW"]),
    );
  });
});
