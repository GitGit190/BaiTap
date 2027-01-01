import { z } from "zod";

const key = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[a-zA-Z0-9_-]+$/);
export const fieldTypes = [
  "text",
  "textarea",
  "number",
  "date",
  "checkbox",
  "radio",
  "select",
  "multiSelect",
  "userPicker",
] as const;
export const fieldTypeSchema = z.enum(fieldTypes);
export const fieldValueSchema = z.union([
  z.string(),
  z.number().finite(),
  z.boolean(),
  z.array(z.string()),
  z.null(),
]);
export const fieldValuesSchema = z.record(key, fieldValueSchema);
export type FieldValue = z.infer<typeof fieldValueSchema>;
export type Rule =
  | {
      fieldId: string;
      operator: "eq" | "neq" | "contains" | "empty";
      value: FieldValue;
    }
  | { mode: "and" | "or"; rules: Rule[] };
export const ruleSchema: z.ZodType<Rule> = z.lazy(() =>
  z.union([
    z.strictObject({
      fieldId: key,
      operator: z.enum(["eq", "neq", "contains", "empty"]),
      value: fieldValueSchema,
    }),
    z.strictObject({
      mode: z.enum(["and", "or"]),
      rules: z.array(ruleSchema).min(1).max(50),
    }),
  ]),
);
export const customFieldSchema = z.strictObject({
  id: key,
  name: z.string().trim().min(1).max(100),
  type: fieldTypeSchema,
  options: z.array(z.string().min(1).max(100)).default([]),
  defaultValue: fieldValueSchema.default(null),
  required: z.boolean().default(false),
  readOnly: z.boolean().default(false),
  visibleWhen: ruleSchema.nullable().default(null),
  requiredWhen: ruleSchema.nullable().default(null),
});
export const taskStatusSchema = z.strictObject({
  id: key,
  name: z.string().trim().min(1).max(100),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  category: z.enum(["todo", "progress", "done"]),
});
const formGroupSchema = z.strictObject({
  id: key,
  name: z.string().max(100),
  rows: z.array(z.array(key).min(1).max(4)),
});
const transitionSchema = z.strictObject({
  id: key,
  from: key,
  to: key,
  requiredFieldIds: z.array(key).default([]),
  condition: ruleSchema.nullable().default(null),
  actor: z.enum(["member", "assignee", "reporter"]).default("member"),
});
export const taskTypeIcons = [
  "checkCircled",
  "fileText",
  "layers",
  "clipboard",
  "listBullet",
  "target",
  "lightningBolt",
  "bookmark",
  "reader",
  "stack",
  "bug",
  "plan",
  "rocket",
  "code",
  "gear",
  "activityLog",
  "archive",
] as const;
const legacyTaskTypeIcons = ["task", "story", "epic"] as const;
export const taskTypeSchema = z.strictObject({
  id: key,
  name: z.string().trim().min(1).max(100),
  icon: z.enum([...taskTypeIcons, ...legacyTaskTypeIcons]).optional(),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional(),
  form: z.array(formGroupSchema),
});
export const workflowSchema = z.strictObject({
    initialStatusId: key,
    positions: z.record(
      key,
      z.strictObject({ x: z.number().finite(), y: z.number().finite() }),
    ),
    transitions: z.array(transitionSchema),
});
export const configurationSchema = z.strictObject({
  fields: z.array(customFieldSchema),
  statuses: z.array(taskStatusSchema).min(1),
  types: z.array(taskTypeSchema).min(1),
  workflow: workflowSchema,
});
export type TaskWorkflow = z.infer<typeof workflowSchema>;
export type TaskConfiguration = z.infer<typeof configurationSchema>;
export type CustomField = z.infer<typeof customFieldSchema>;
export type ConfigStatus = z.infer<typeof taskStatusSchema>;
export type ConfigTaskType = z.infer<typeof taskTypeSchema>;
export const configuredTaskSchema = z.strictObject({
  typeId: key,
  statusId: key,
  revision: z.int().positive(),
  values: z.record(key, fieldValueSchema),
});
export type ConfiguredTask = z.infer<typeof configuredTaskSchema>;

export function evaluateRule(
  rule: Rule | null,
  values: Record<string, FieldValue>,
): boolean {
  if (!rule) return true;
  if ("mode" in rule)
    return rule.mode === "and"
      ? rule.rules.every((item) => evaluateRule(item, values))
      : rule.rules.some((item) => evaluateRule(item, values));
  const actual = values[rule.fieldId] ?? null;
  if (rule.operator === "empty")
    return (
      actual === null ||
      actual === "" ||
      (Array.isArray(actual) && !actual.length)
    );
  if (rule.operator === "contains")
    return Array.isArray(actual)
      ? actual.includes(String(rule.value))
      : typeof actual === "string" && actual.includes(String(rule.value));
  const equal = JSON.stringify(actual) === JSON.stringify(rule.value);
  return rule.operator === "eq" ? equal : !equal;
}

export function fieldAccepts(field: CustomField, value: FieldValue): boolean {
  if (value === null) return true;
  switch (field.type) {
    case "number":
      return typeof value === "number" && Number.isFinite(value);
    case "checkbox":
      return typeof value === "boolean";
    case "date":
      return typeof value === "string" && z.iso.date().safeParse(value).success;
    case "radio":
    case "select":
      return typeof value === "string" && field.options.includes(value);
    case "multiSelect":
      return (
        Array.isArray(value) &&
        new Set(value).size === value.length &&
        value.every((v) => field.options.includes(v))
      );
    case "userPicker":
      return typeof value === "string" && z.uuid().safeParse(value).success;
    default:
      return typeof value === "string";
  }
}

export function configurationIssues(config: TaskConfiguration): string[] {
  const issues: string[] = [];
  const fields = new Set(config.fields.map((field) => field.id));
  const statuses = new Set(config.statuses.map((status) => status.id));
  if (
    fields.size !== config.fields.length ||
    statuses.size !== config.statuses.length ||
    new Set(config.types.map((type) => type.id)).size !== config.types.length
  )
    issues.push("DUPLICATE_ID");
  function ruleReferences(rule: Rule | null, available: Set<string>) {
    if (!rule) return;
    if ("mode" in rule)
      rule.rules.forEach((child) => ruleReferences(child, available));
    else if (!available.has(rule.fieldId)) issues.push("UNKNOWN_RULE_FIELD");
  }
  for (const field of config.fields) {
    if (!fieldAccepts(field, field.defaultValue))
      issues.push("INVALID_DEFAULT");
    if (
      ["radio", "select", "multiSelect"].includes(field.type) &&
      (!field.options.length ||
        new Set(field.options).size !== field.options.length)
    )
      issues.push("INVALID_OPTIONS");
    ruleReferences(field.visibleWhen, fields);
    ruleReferences(field.requiredWhen, fields);
  }
  for (const type of config.types) {
    const layout = type.form.flatMap((group) => group.rows.flat());
    const available = new Set(layout);
    if (
      available.size !== layout.length ||
      layout.some((id) => !fields.has(id))
    )
      issues.push("INVALID_LAYOUT");
    if (new Set(type.form.map((group) => group.id)).size !== type.form.length)
      issues.push("DUPLICATE_GROUP");
    for (const id of available) {
      const field = config.fields.find((item) => item.id === id);
      if (field) {
        ruleReferences(field.visibleWhen, available);
        ruleReferences(field.requiredWhen, available);
      }
    }
  }
  {
    const workflow = config.workflow;
    const nodes = statuses;
    if (
      !nodes.has(workflow.initialStatusId)
    )
      issues.push("INVALID_WORKFLOW");
    if (
      new Set(workflow.transitions.map((edge) => edge.id)).size !==
        workflow.transitions.length ||
      new Set(workflow.transitions.map((edge) => edge.from + ":" + edge.to))
        .size !== workflow.transitions.length
    )
      issues.push("DUPLICATE_TRANSITION");
    for (const edge of workflow.transitions) {
      if (
        !nodes.has(edge.from) ||
        !nodes.has(edge.to) ||
        edge.requiredFieldIds.some((id) => !fields.has(id))
      )
        issues.push("INVALID_TRANSITION");
      ruleReferences(edge.condition, fields);
    }
  }
  return [...new Set(issues)];
}

export function validateFieldValues(
  config: TaskConfiguration,
  type: ConfigTaskType,
  values: Record<string, FieldValue>,
  previous: Record<string, FieldValue> = {},
  requiredIds: string[] = [],
): Record<string, string> {
  const errors: Record<string, string> = {};
  const ids = new Set(type.form.flatMap((group) => group.rows.flat()));
  for (const id of Object.keys(values))
    if (!ids.has(id)) errors[id] = "UNKNOWN_FIELD";
  for (const field of config.fields.filter((item) => ids.has(item.id))) {
    const value = values[field.id] ?? null;
    const visible =
      requiredIds.includes(field.id) || evaluateRule(field.visibleWhen, values);
    if (
      (!visible || field.readOnly) &&
      JSON.stringify(value) !==
        JSON.stringify(previous[field.id] ?? field.defaultValue)
    )
      errors[field.id] = "READ_ONLY_FIELD";
    else if (!fieldAccepts(field, value)) errors[field.id] = "INVALID_VALUE";
    else if (
      visible &&
      (field.required ||
        (field.requiredWhen && evaluateRule(field.requiredWhen, values)) ||
        requiredIds.includes(field.id)) &&
      (value === null ||
        value === "" ||
        (Array.isArray(value) && !value.length))
    )
      errors[field.id] = "REQUIRED_FIELD";
  }
  return errors;
}

export function formDefaults(
  config: TaskConfiguration,
  type: ConfigTaskType,
): Record<string, FieldValue> {
  const ids = new Set(type.form.flatMap((group) => group.rows.flat()));
  return Object.fromEntries(
    config.fields
      .filter((field) => ids.has(field.id))
      .map((field) => [field.id, field.defaultValue]),
  );
}

export function transitionFormType(
  type: ConfigTaskType,
  requiredIds: string[],
): ConfigTaskType {
  const existing = new Set(type.form.flatMap((group) => group.rows.flat()));
  const missing = [...new Set(requiredIds)].filter((id) => !existing.has(id));
  if (!missing.length) return type;
  return {
    ...type,
    form: [
      ...type.form,
      { id: "transition_fields", name: "", rows: missing.map((id) => [id]) },
    ],
  };
}

export function compatibleStatus(
  status: ConfigStatus,
): "TODO" | "IN_PROGRESS" | "IN_REVIEW" | "DONE" {
  if (status.category === "done") return "DONE";
  if (status.category === "todo") return "TODO";
  return status.id === "IN_REVIEW" ? "IN_REVIEW" : "IN_PROGRESS";
}

export function legacyConfiguration(): TaskConfiguration {
  const ids = ["TODO", "IN_PROGRESS", "IN_REVIEW", "DONE"];
  return {
    fields: [],
    statuses: ids.map((id, i) => ({
      id,
      name: ["To Do", "In Progress", "In Review", "Done"][i],
      color: ["#64748b", "#2563eb", "#9333ea", "#16a34a"][i],
      category: i === 0 ? "todo" : i === 3 ? "done" : "progress",
    })),
    types: [
      {
        id: "task",
        name: "Task",
        form: [],
      },
    ],
    workflow: {
          initialStatusId: "TODO",
          positions: Object.fromEntries(
            ids.map((id, i) => [id, { x: i * 220, y: 80 }]),
          ),
          transitions: ids.flatMap((from) =>
            ids
              .filter((to) => to !== from)
              .map((to) => ({
                id: from + "_" + to,
                from,
                to,
                requiredFieldIds: [],
                condition: null,
                actor: "member" as const,
              })),
          ),
    },
  };
}
