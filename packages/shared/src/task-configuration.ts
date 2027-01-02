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
  "attachment",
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
/** Compares answers before a transition is allowed. */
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
const optionsSchema = z.array(z.string().min(1).max(100));
export const customFieldSchema = z.strictObject({
  id: key,
  name: z.string().trim().min(1).max(100),
  type: fieldTypeSchema,
  /** Used by forms saved before every form kept its own options. */
  options: optionsSchema.default([]),
  defaultValue: fieldValueSchema.default(null),
  required: z.boolean().default(false),
  readOnly: z.boolean().default(false),
  visibleWhen: ruleSchema.nullable().default(null),
  requiredWhen: ruleSchema.nullable().default(null),
});
export const newCustomField = (
  id: string,
  name: string,
  type: CustomField["type"],
  options: string[] = [],
): CustomField => ({
  id,
  name,
  type,
  options,
  defaultValue: null,
  required: false,
  readOnly: false,
  visibleWhen: null,
  requiredWhen: null,
});

/** From the least to the most urgent. */
export const priorities = ["LOWEST", "LOW", "MEDIUM", "HIGH", "HIGHEST"] as const;
const DEFAULT_PRIORITY = "MEDIUM";
export const PRIORITY_FIELD_ID = "builtin_priority";
export const ASSIGNEE_FIELD_ID = "builtin_assignee";
export const DUE_DATE_FIELD_ID = "builtin_due_date";
export const ATTACHMENT_FIELD_ID = "builtin_attachment";
const priorityOptions: string[] = [...priorities].reverse();
/** Every project starts with these fields and keeps them. */
export const builtinFields = (): CustomField[] => [
  newCustomField(PRIORITY_FIELD_ID, "Priority", "select", [...priorityOptions]),
  newCustomField(ASSIGNEE_FIELD_ID, "Assignee", "userPicker"),
  newCustomField(DUE_DATE_FIELD_ID, "Due date", "date"),
  newCustomField(ATTACHMENT_FIELD_ID, "Attachment", "attachment"),
];
export const builtinFieldIds: readonly string[] = builtinFields().map((field) => field.id);
/** Built-in fields stored on the work item itself, which boards and reports read. */
export const taskFieldIds: readonly string[] = [
  PRIORITY_FIELD_ID,
  ASSIGNEE_FIELD_ID,
  DUE_DATE_FIELD_ID,
];
export const taskStatusSchema = z.strictObject({
  id: key,
  name: z.string().trim().min(1).max(100),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  category: z.enum(["todo", "progress", "done"]),
});
/** Every form collects the task title and its summary, stored as the task description. */
export const TITLE_FIELD_ID = "system_title";
export const SUMMARY_FIELD_ID = "system_summary";
export const systemFieldIds: readonly string[] = [
  TITLE_FIELD_ID,
  SUMMARY_FIELD_ID,
];
export const FORM_ROW_LIMIT = 4;
const formRowSchema = z.array(key).min(1).max(FORM_ROW_LIMIT);
/** A row sits directly on the form, a group is created explicitly by an admin. */
const formBlockSchema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("row"), fieldIds: formRowSchema }),
  z.strictObject({
    kind: z.literal("group"),
    id: key,
    name: z.string().max(100),
    rows: z.array(formRowSchema).min(1),
  }),
]);
const formFieldSchema = z.strictObject({
  fieldId: key,
  /** Overrides the field name on this form. Empty uses the field name. */
  title: z.string().max(100),
  subtitle: z.string().max(500),
  required: z.boolean(),
  /** Choices offered on this form. Missing on older forms, which use those of the field. */
  options: optionsSchema.optional(),
  /** Filled in when a work item is created from this form. */
  defaultValue: fieldValueSchema.default(null),
  /** Keeps the default value, so it needs one. */
  readOnly: z.boolean().default(false),
});
/** Shows its blocks below a select field while the answer is one of the options. */
const formConditionSchema = z.strictObject({
  id: key,
  fieldId: key,
  options: optionsSchema,
  layout: z.array(formBlockSchema),
});
export const taskFormSchema = z.strictObject({
  id: key,
  name: z.string().trim().min(1).max(100),
  typeId: key,
  fields: z.array(formFieldSchema),
  layout: z.array(formBlockSchema),
  conditions: z.array(formConditionSchema).default([]),
});
export type FormCondition = z.infer<typeof formConditionSchema>;
export type FormField = z.infer<typeof formFieldSchema>;
export type FormBlock = z.infer<typeof formBlockSchema>;
export type TaskForm = z.infer<typeof taskFormSchema>;
export const transitionActors = [
  "member",
  "assignee",
  "reporter",
  "manager",
  "admin",
  "people",
] as const;
const transitionSchema = z.strictObject({
  id: key,
  from: key,
  to: key,
  requiredFieldIds: z.array(key).default([]),
  condition: ruleSchema.nullable().default(null),
  actor: z.enum(transitionActors).default("member"),
  /** The accounts allowed to move the work item when the actor is "people". */
  actorIds: z.array(z.uuid()).default([]),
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
export const workflowSchema = z.strictObject({
  initialStatusId: key,
  /** A status is part of the workflow once it has a position in the diagram. */
  positions: z.record(
    key,
    z.strictObject({ x: z.number().finite(), y: z.number().finite() }),
  ),
  transitions: z.array(transitionSchema),
});
export const taskTypeSchema = z.strictObject({
  id: key,
  name: z.string().trim().min(1).max(100),
  icon: z.enum([...taskTypeIcons, ...legacyTaskTypeIcons]).optional(),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional(),
  workflow: workflowSchema,
});
export const configurationSchema = z.strictObject({
  fields: z.array(customFieldSchema),
  statuses: z.array(taskStatusSchema).min(1),
  types: z.array(taskTypeSchema).min(1),
  forms: z.array(taskFormSchema),
});
export type TaskWorkflow = z.infer<typeof workflowSchema>;
export type WorkflowTransition = TaskWorkflow["transitions"][number];
export type TaskConfiguration = z.infer<typeof configurationSchema>;
export type CustomField = z.infer<typeof customFieldSchema>;
export type ConfigStatus = z.infer<typeof taskStatusSchema>;
export type ConfigTaskType = z.infer<typeof taskTypeSchema>;
export const configuredTaskSchema = z.strictObject({
  typeId: key,
  formId: key.optional(),
  statusId: key,
  revision: z.int().positive(),
  values: z.record(key, fieldValueSchema),
});
export type ConfiguredTask = z.infer<typeof configuredTaskSchema>;

export const blockRows = (block: FormBlock): string[][] =>
  block.kind === "row" ? [block.fieldIds] : block.rows;

/** Every field as the form lists them, with conditional fields right after their row. */
export function layoutFieldIds(form: TaskForm): string[] {
  const ids: string[] = [];
  const visited = new Set<string>();
  const visit = (layout: FormBlock[]) => {
    for (const row of layout.flatMap(blockRows)) {
      ids.push(...row);
      for (const condition of form.conditions) {
        if (!row.includes(condition.fieldId) || visited.has(condition.id)) continue;
        visited.add(condition.id);
        visit(condition.layout);
      }
    }
  };
  visit(form.layout);
  return ids;
}

/** Custom fields placed on a form, without the title and summary. */
export const customFieldIds = (form: TaskForm): string[] =>
  layoutFieldIds(form).filter((id) => !systemFieldIds.includes(id));

export const newFormField = (fieldId: string): FormField => ({
  fieldId,
  title: "",
  subtitle: "",
  required: systemFieldIds.includes(fieldId),
  options: [],
  defaultValue: fieldId === PRIORITY_FIELD_ID ? DEFAULT_PRIORITY : null,
  readOnly: false,
});

export function newTaskForm(id: string, name: string, typeId: string): TaskForm {
  return {
    id,
    name,
    typeId,
    fields: systemFieldIds.map(newFormField),
    layout: systemFieldIds.map((fieldId) => ({
      kind: "row",
      fieldIds: [fieldId],
    })),
    conditions: [],
  };
}

/** Adds fields below everything else, one per row. */
export const withFields = (form: TaskForm, ids: readonly string[]): TaskForm => ({
  ...form,
  fields: [...form.fields, ...ids.map(newFormField)],
  layout: [...form.layout, ...ids.map((id): FormBlock => ({ kind: "row", fieldIds: [id] }))],
});

/** Finds the form a task belongs to, falling back to the first form of its type. */
export function taskForm(
  config: TaskConfiguration,
  task: { typeId: string; formId?: string },
): TaskForm {
  const forms = config.forms.filter((form) => form.typeId === task.typeId);
  return (
    forms.find((form) => form.id === task.formId) ??
    forms[0] ??
    withFields(newTaskForm("default", "Default", task.typeId), taskFieldIds)
  );
}

export function ruleFieldIds(rule: Rule | null): string[] {
  if (!rule) return [];
  return "mode" in rule ? rule.rules.flatMap(ruleFieldIds) : [rule.fieldId];
}

export function referencedFieldIds(config: TaskConfiguration): string[] {
  const edges = config.types.flatMap((type) => type.workflow.transitions);
  return [
    ...new Set([
      ...config.forms.flatMap(customFieldIds),
      ...edges.flatMap((edge) => [
        ...edge.requiredFieldIds,
        ...ruleFieldIds(edge.condition),
      ]),
    ]),
  ];
}

/** The statuses a work item can have while it follows this workflow. */
export const workflowStatusIds = (workflow: TaskWorkflow): string[] => [
  ...new Set([
    workflow.initialStatusId,
    ...Object.keys(workflow.positions),
    ...workflow.transitions.flatMap((edge) => [edge.from, edge.to]),
  ]),
];

/** Takes a status out of a workflow together with its transitions. */
export function withoutStatus(workflow: TaskWorkflow, statusId: string): TaskWorkflow {
  return {
    ...workflow,
    positions: Object.fromEntries(
      Object.entries(workflow.positions).filter(([id]) => id !== statusId),
    ),
    transitions: workflow.transitions.filter(
      (edge) => edge.from !== statusId && edge.to !== statusId,
    ),
  };
}

/** Whether an account may use a transition, besides the permission to change statuses. */
export function canUseTransition(
  edge: WorkflowTransition,
  task: { assigneeId: string | null; reporterId: string },
  user: { id: string; admin: boolean; manager: boolean },
): boolean {
  switch (edge.actor) {
    case "assignee":
      return task.assigneeId === user.id;
    case "reporter":
      return task.reporterId === user.id;
    case "manager":
      return user.manager || user.admin;
    case "admin":
      return user.admin;
    case "people":
      return edge.actorIds.includes(user.id);
    default:
      return true;
  }
}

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
  // A checkbox nobody touched is not ticked.
  const compared = rule.value === false ? (actual ?? false) : actual;
  const equal = JSON.stringify(compared) === JSON.stringify(rule.value);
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
      return typeof value === "string" && (!field.options.length || field.options.includes(value));
    case "multiSelect":
      return (
        Array.isArray(value) &&
        new Set(value).size === value.length &&
        value.every((v) => !field.options.length || field.options.includes(v))
      );
    case "userPicker":
      return typeof value === "string" && z.uuid().safeParse(value).success;
    case "attachment":
      return (
        Array.isArray(value) &&
        new Set(value).size === value.length &&
        value.every((id) => z.uuid().safeParse(id).success)
      );
    default:
      return typeof value === "string";
  }
}

/** The field with the options of one form. */
export function fieldOnForm(form: TaskForm, field: CustomField): CustomField {
  // Boards and reports rely on the priorities, so every form offers the same ones.
  if (field.id === PRIORITY_FIELD_ID) return { ...field, options: priorityOptions };
  const settings = form.fields.find((item) => item.fieldId === field.id);
  return settings?.options ? { ...field, options: settings.options } : field;
}

/** Every option a field has on any form, for rules and filters that are not tied to one. */
export function fieldOnAnyForm(config: TaskConfiguration, field: CustomField): CustomField {
  const options = config.forms
    .filter((form) => form.fields.some((item) => item.fieldId === field.id))
    .map((form) => fieldOnForm(form, field).options);
  if (!options.length) return field;
  // A form without predefined options accepts free text.
  return {
    ...field,
    options: options.every((list) => list.length) ? [...new Set(options.flat())] : [],
  };
}

/** Files and people depend on the team a work item is created in, so a form cannot preset them. */
export const supportsDefault = (type: CustomField["type"]): boolean =>
  type !== "attachment" && type !== "userPicker";

function hasValidDefault(settings: FormField, field?: CustomField): boolean {
  if (isEmptyValue(settings.defaultValue)) return !settings.readOnly;
  return (
    !!field &&
    supportsDefault(field.type) &&
    fieldAccepts(
      field.id === PRIORITY_FIELD_ID
        ? { ...field, options: priorityOptions }
        : { ...field, options: settings.options ?? field.options },
      settings.defaultValue,
    )
  );
}

/** Drops defaults that no longer fit after a field changed its type or options. */
export function removeInvalidDefaults(config: TaskConfiguration) {
  const fields = new Map(config.fields.map((field) => [field.id, field]));
  for (const settings of config.forms.flatMap((form) => form.fields))
    if (!hasValidDefault(settings, fields.get(settings.fieldId))) {
      settings.defaultValue = null;
      settings.readOnly = false;
    }
}

/** Puts the fields of a condition back on the form, below the block of its select. */
export function releaseCondition(form: TaskForm, id: string): TaskForm {
  const released = form.conditions.find((condition) => condition.id === id);
  if (!released) return form;
  let placed = false;
  const release = (layout: FormBlock[]) => layout.flatMap((block) => {
    if (placed || !blockRows(block).flat().includes(released.fieldId)) return [block];
    placed = true;
    return [block, ...released.layout];
  });
  const layout = release(form.layout);
  const conditions = form.conditions
    .filter((condition) => condition !== released)
    .map((condition) => ({ ...condition, layout: release(condition.layout) }));
  return { ...form, conditions, layout: placed ? layout : [...layout, ...released.layout] };
}

/** Drops conditions whose field is no longer a select on the form, and options it lost. */
export function removeInvalidConditions(config: TaskConfiguration) {
  const selects = new Map(
    config.fields.flatMap((field) => (field.type === "select" ? [[field.id, field]] : [])),
  );
  config.forms = config.forms.map((form) => {
    const placed = new Set(form.fields.map((item) => item.fieldId));
    let next = form;
    for (const { id, fieldId } of [...form.conditions].reverse())
      if (!selects.has(fieldId) || !placed.has(fieldId)) next = releaseCondition(next, id);
    return {
      ...next,
      conditions: next.conditions.map((condition) => {
        const { options } = fieldOnForm(next, selects.get(condition.fieldId)!);
        return {
          ...condition,
          options: condition.options.filter((option) => options.includes(option)),
        };
      }),
    };
  });
}

export function configurationIssues(config: TaskConfiguration): string[] {
  const issues: string[] = [];
  const fields = new Set(config.fields.map((field) => field.id));
  const statuses = new Set(config.statuses.map((status) => status.id));
  if (
    fields.size !== config.fields.length ||
    statuses.size !== config.statuses.length ||
    new Set(config.types.map((type) => type.id)).size !== config.types.length ||
    new Set(config.forms.map((form) => form.id)).size !== config.forms.length ||
    systemFieldIds.some((id) => fields.has(id))
  )
    issues.push("DUPLICATE_ID");
  function ruleReferences(rule: Rule | null, available: Set<string>) {
    if (!rule) return;
    if ("mode" in rule)
      rule.rules.forEach((child) => ruleReferences(child, available));
    else if (!available.has(rule.fieldId)) issues.push("UNKNOWN_RULE_FIELD");
  }
  const builtin = new Map(builtinFields().map((field) => [field.id, field.type]));
  for (const field of config.fields) {
    if (builtin.has(field.id) && builtin.get(field.id) !== field.type)
      issues.push("BUILTIN_FIELD");
    if (
      ["radio", "select", "multiSelect"].includes(field.type) &&
      new Set(field.options).size !== field.options.length
    )
      issues.push("INVALID_OPTIONS");
  }
  const types = new Set(config.types.map((type) => type.id));
  for (const form of config.forms) {
    if (!types.has(form.typeId)) issues.push("UNKNOWN_FORM_TYPE");
    if (form.fields.some(({ options = [] }) => new Set(options).size !== options.length))
      issues.push("INVALID_OPTIONS");
    const layout = [...form.layout, ...form.conditions.flatMap((condition) => condition.layout)]
      .flatMap((block) => blockRows(block).flat());
    const placed = new Set(layout);
    const settings = new Set(form.fields.map((field) => field.fieldId));
    if (
      placed.size !== layout.length ||
      settings.size !== form.fields.length ||
      settings.size !== placed.size ||
      layout.some((id) => !settings.has(id)) ||
      // A condition inside itself is never reached from the top of the form.
      layoutFieldIds(form).length !== layout.length ||
      customFieldIds(form).some((id) => !fields.has(id))
    )
      issues.push("INVALID_LAYOUT");
    if (
      form.fields.some(
        (item) =>
          !hasValidDefault(
            item,
            config.fields.find((field) => field.id === item.fieldId),
          ),
      )
    )
      issues.push("INVALID_DEFAULT");
    for (const condition of form.conditions) {
      const select = config.fields.find((field) => field.id === condition.fieldId);
      const options = select && fieldOnForm(form, select).options;
      if (
        select?.type !== "select" ||
        !placed.has(select.id) ||
        condition.options.some((option) => !options?.includes(option)) ||
        condition.layout.some((block) =>
          blockRows(block).flat().some((id) => systemFieldIds.includes(id)))
      )
        issues.push("INVALID_CONDITION");
      // Nobody would ever see these fields.
      if (condition.layout.length && !condition.options.length)
        issues.push("EMPTY_CONDITION");
    }
    if (systemFieldIds.some((id) => !placed.has(id)))
      issues.push("MISSING_SYSTEM_FIELD");
    const groups = [...form.layout, ...form.conditions.flatMap((condition) => condition.layout)]
      .flatMap((block) => (block.kind === "group" ? [block.id] : []));
    const conditions = new Set(form.conditions.map((condition) => condition.id));
    if (new Set(groups).size !== groups.length || conditions.size !== form.conditions.length) issues.push("DUPLICATE_GROUP");
  }
  for (const { workflow } of config.types) {
    if (workflowStatusIds(workflow).some((id) => !statuses.has(id)))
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
        edge.from === edge.to ||
        (edge.actor === "people" && !edge.actorIds.length) ||
        edge.requiredFieldIds.some((id) => !fields.has(id))
      )
        issues.push("INVALID_TRANSITION");
      ruleReferences(edge.condition, fields);
    }
  }
  return [...new Set(issues)];
}

export const isEmptyValue = (value: FieldValue | undefined): boolean =>
  value === null ||
  value === undefined ||
  (typeof value === "string" && !value.trim()) ||
  (Array.isArray(value) && !value.length);

export function validateFieldValues(
  config: TaskConfiguration,
  form: TaskForm,
  values: Record<string, FieldValue>,
  requiredIds: string[] = [],
): Record<string, string> {
  const errors: Record<string, string> = {};
  const ids = new Set(customFieldIds(form));
  for (const id of Object.keys(values))
    if (!ids.has(id)) errors[id] = "UNKNOWN_FIELD";
  for (const field of config.fields.filter((item) => ids.has(item.id))) {
    const value = values[field.id] ?? null;
    if (!fieldAccepts(fieldOnForm(form, field), value)) errors[field.id] = "INVALID_VALUE";
    else if (requiredIds.includes(field.id) && isEmptyValue(value))
      errors[field.id] = "REQUIRED_FIELD";
  }
  return errors;
}

/** The title and summary are always required, whatever an older form has stored. */
export const isRequiredFormField = (field: FormField): boolean =>
  field.required || systemFieldIds.includes(field.fieldId);

/**
 * Fields whose condition does not hold. A hidden select also hides what depends
 * on it. A transition always shows the fields it requires.
 */
export function hiddenFieldIds(
  form: TaskForm,
  values: Record<string, FieldValue>,
  shownIds: string[] = [],
): string[] {
  const conditions = new Map(
    form.conditions.flatMap((condition) =>
      condition.layout.flatMap((block) =>
        blockRows(block).flat().map((id) => [id, condition] as const)),
    ),
  );
  const isVisible = (id: string): boolean => {
    const condition = conditions.get(id);
    return (
      !condition ||
      shownIds.includes(id) ||
      (condition.options.includes(String(values[condition.fieldId] ?? "")) &&
        isVisible(condition.fieldId))
    );
  };
  return customFieldIds(form).filter((id) => !isVisible(id));
}

/** Required fields that the given answers show. */
export function activeRequiredIds(
  form: TaskForm,
  values: Record<string, FieldValue>,
  shownIds: string[] = [],
): string[] {
  const hidden = new Set(hiddenFieldIds(form, values, shownIds));
  return form.fields
    .filter((item) => !hidden.has(item.fieldId) && isRequiredFormField(item))
    .map((item) => item.fieldId);
}

/** Answers without the ones to hidden fields. */
export const visibleAnswers = (
  form: TaskForm,
  values: Record<string, FieldValue>,
): Record<string, FieldValue> => {
  const hidden = new Set(hiddenFieldIds(form, values));
  return Object.fromEntries(
    Object.entries(values).map(([id, value]) => [id, hidden.has(id) ? null : value]),
  );
};

/**
 * Required fields to enforce when an existing work item changes. Ones that were
 * already required and empty stay optional, so older items can still be saved.
 */
export function enforcedRequiredIds(
  form: TaskForm,
  previous: Record<string, FieldValue>,
  next: Record<string, FieldValue>,
  shownIds: string[] = [],
): string[] {
  const before = new Set(activeRequiredIds(form, previous));
  return activeRequiredIds(form, next, shownIds).filter(
    (id) => !before.has(id) || !isEmptyValue(previous[id]),
  );
}

/** Checks a new work item against the required fields of the form it was created from. */
export function validateSubmission(
  config: TaskConfiguration,
  form: TaskForm,
  input: {
    title: string;
    summary: string | null;
    values: Record<string, FieldValue>;
  },
): Record<string, string> {
  const values = visibleAnswers(form, input.values);
  const hidden = new Set(hiddenFieldIds(form, input.values));
  const required = activeRequiredIds(form, input.values);
  const errors = validateFieldValues(config, form, values, required);
  if (isEmptyValue(input.title)) errors[TITLE_FIELD_ID] = "REQUIRED_FIELD";
  if (isEmptyValue(input.summary)) errors[SUMMARY_FIELD_ID] = "REQUIRED_FIELD";
  // A required checkbox has to be ticked, so an unticked one counts as empty.
  for (const id of required)
    if (values[id] === false) errors[id] = "REQUIRED_FIELD";
  for (const [id, value] of Object.entries(readOnlyValues(form)))
    if (!hidden.has(id) && !sameValue(input.values[id], value)) errors[id] = "READ_ONLY_FIELD";
  return errors;
}

export const sameValue = (
  left: FieldValue | undefined,
  right: FieldValue | undefined,
): boolean => JSON.stringify(left ?? null) === JSON.stringify(right ?? null);

/** Empty values for a work item that already exists, where defaults no longer apply. */
export const emptyValues = (form: TaskForm): Record<string, FieldValue> =>
  Object.fromEntries(customFieldIds(form).map((id) => [id, null]));

/** Starting values for a new work item. */
export function formDefaults(form: TaskForm): Record<string, FieldValue> {
  const defaults = new Map(
    form.fields.map((field) => [field.fieldId, field.defaultValue]),
  );
  return Object.fromEntries(
    customFieldIds(form).map((id) => [
      id,
      defaults.get(id) ?? (id === PRIORITY_FIELD_ID ? DEFAULT_PRIORITY : null),
    ]),
  );
}

type TaskFieldSource = {
  priority: string;
  assigneeId: string | null;
  dueDate: string | null;
  configured?: ConfiguredTask;
};

/** Every answer of a work item, including the built-in fields it stores itself. */
export const taskValues = (task: TaskFieldSource): Record<string, FieldValue> => ({
  ...task.configured?.values,
  [PRIORITY_FIELD_ID]: task.priority,
  [ASSIGNEE_FIELD_ID]: task.assigneeId,
  [DUE_DATE_FIELD_ID]: task.dueDate,
});

/** The answers kept in the custom values of a work item. */
export const withoutTaskFields = (
  values: Record<string, FieldValue>,
): Record<string, FieldValue> =>
  Object.fromEntries(Object.entries(values).filter(([id]) => !taskFieldIds.includes(id)));

/** The form for somebody who may not assign work items. */
export function withoutAssignee(form: TaskForm): TaskForm {
  const strip = (layout: FormBlock[]) => layout.flatMap((block): FormBlock[] => {
    const rows = blockRows(block)
      .map((row) => row.filter((id) => id !== ASSIGNEE_FIELD_ID))
      .filter((row) => row.length);
    if (!rows.length) return [];
    return [block.kind === "row" ? { ...block, fieldIds: rows[0] } : { ...block, rows }];
  });
  return {
    ...form,
    fields: form.fields.filter((item) => item.fieldId !== ASSIGNEE_FIELD_ID),
    layout: strip(form.layout),
    conditions: form.conditions.map((condition) => ({
      ...condition, layout: strip(condition.layout),
    })),
  };
}

export const readOnlyValues = (form: TaskForm): Record<string, FieldValue> =>
  Object.fromEntries(
    form.fields
      .filter((field) => field.readOnly)
      .map((field) => [field.fieldId, field.defaultValue]),
  );

/**
 * Read-only fields of an existing work item. One stays editable when a transition
 * requires it while it is empty, or when its value is not an option of this form,
 * otherwise the item could never be saved.
 */
export const lockedFieldIds = (
  config: TaskConfiguration,
  form: TaskForm,
  values: Record<string, FieldValue>,
  requiredIds: string[] = [],
): string[] =>
  Object.keys(readOnlyValues(form)).filter(
    (id) =>
      (!requiredIds.includes(id) || !isEmptyValue(values[id])) &&
      config.fields.some(
        (field) =>
          field.id === id &&
          fieldAccepts(fieldOnForm(form, field), values[id] ?? null),
      ),
  );

/** Adds the fields a transition needs when the form does not contain them. */
export function transitionForm(
  config: TaskConfiguration,
  form: TaskForm,
  requiredIds: string[],
): TaskForm {
  const existing = new Set(layoutFieldIds(form));
  const missing = [...new Set(requiredIds)].filter((id) => !existing.has(id));
  if (!missing.length) return form;
  return {
    ...form,
    fields: [...form.fields, ...missing.map((id) => {
      const field = config.fields.find((item) => item.id === id);
      return {
        ...newFormField(id),
        options: field && fieldOnAnyForm(config, field).options,
      };
    })],
    layout: [
      ...form.layout,
      ...missing.map((id) => ({ kind: "row" as const, fieldIds: [id] })),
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

export const newTransition = (
  id: string,
  from: string,
  to: string,
): WorkflowTransition => ({
  id,
  from,
  to,
  requiredFieldIds: [],
  condition: null,
  actor: "member",
  actorIds: [],
});

export function legacyConfiguration(): TaskConfiguration {
  const ids = ["TODO", "IN_PROGRESS", "IN_REVIEW", "DONE"];
  return {
    fields: builtinFields(),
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
        workflow: {
          initialStatusId: "TODO",
          positions: Object.fromEntries(
            ids.map((id, i) => [id, { x: i * 220, y: 80 }]),
          ),
          transitions: ids.flatMap((from) =>
            ids
              .filter((to) => to !== from)
              .map((to) => newTransition(from + "_" + to, from, to)),
          ),
        },
      },
    ],
    forms: [],
  };
}
