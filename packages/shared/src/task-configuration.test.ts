import { describe, expect, it } from "vitest";
import {
  configurationIssues,
  evaluateRule,
  fieldAccepts,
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
  it("does not require hidden fields and preserves read-only values", () => {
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
    ).toEqual({ severity: "REQUIRED_FIELD" });
    config.fields[0].readOnly = true;
    expect(
      validateFieldValues(
        config,
        type,
        { flag: true, severity: "high" },
        { severity: "low" },
      ),
    ).toEqual({ severity: "READ_ONLY_FIELD" });
  });
  it("rejects dangling workflow and form references", () => {
    const config = legacyConfiguration();
    expect(configurationIssues(config)).toEqual([]);
    config.types[0].form = [{ id: "group", name: "", rows: [["missing"]] }];
    config.types[0].workflow.initialStatusId = "missing";
    expect(configurationIssues(config)).toEqual(
      expect.arrayContaining(["INVALID_LAYOUT", "INVALID_WORKFLOW"]),
    );
  });
});
