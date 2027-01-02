import { z } from "zod";
import {
  blockRows,
  builtinFields,
  configurationSchema,
  taskFieldIds,
  taskFormSchema,
  withFields,
  type FormBlock,
  type Rule,
  ruleSchema,
  taskTypeSchema,
  workflowSchema,
  workflowStatusIds,
  newFormField,
  newTaskForm,
  type TaskConfiguration,
  type TaskForm,
  type TaskWorkflow,
} from "@colen/shared";

const oldWorkflow = workflowSchema.extend({ statusIds: z.array(z.string()).min(1) });
const oldGroup = z.strictObject({
  id: z.string(),
  name: z.string(),
  rows: z.array(z.array(z.string())),
});
const sharedType = taskTypeSchema.omit({ workflow: true });
const typeWithForm = sharedType.extend({ form: z.array(oldGroup) });
/** All types of a project followed one workflow. */
const sharedWorkflowConfiguration = configurationSchema.extend({
  types: z.array(sharedType).min(1),
  workflow: workflowSchema,
});
/** Each type owned a single form and the project a workflow. */
const typeFormConfiguration = sharedWorkflowConfiguration.omit({ forms: true }).extend({
  types: z.array(typeWithForm).min(1),
});
/** Each type owned a single form and a workflow. */
const typeWorkflowConfiguration = typeFormConfiguration
  .omit({ workflow: true })
  .extend({ types: z.array(typeWithForm.extend({ workflow: oldWorkflow })).min(1) });

type TypeWithForm = z.infer<typeof typeWithForm>;

/** Reuses the type ID for its form, so saved links and every revision agree on it. */
function migrateForms(types: TypeWithForm[]): TaskForm[] {
  return types.filter((type) => type.form.length).map((type): TaskForm => {
      const form = newTaskForm(type.id, type.name, type.id);
      const ids = type.form.flatMap((group) => group.rows.flat());
      const blocks = type.form.flatMap((group): TaskForm["layout"] => {
        if (group.name.trim() && group.rows.length)
          return [{ kind: "group", id: group.id, name: group.name, rows: group.rows }];
        return group.rows.map((fieldIds) => ({ kind: "row", fieldIds }));
      });
      // Without options of their own, migrated forms keep using those of the field.
      return {
        ...form,
        fields: [...form.fields, ...ids.map((id) => ({ ...newFormField(id), options: undefined }))],
        layout: [...form.layout, ...blocks],
      };
    });
}

/** Statuses used to be part of every workflow, with or without a saved position. */
function placeStatuses(workflow: TaskWorkflow, statusIds: string[]): TaskWorkflow {
  const positions = { ...workflow.positions };
  for (const id of [...statusIds, ...workflowStatusIds(workflow)])
    positions[id] ??= { x: Object.keys(positions).length * 220, y: 80 };
  return { ...workflow, positions };
}

function migrateConfiguration(raw: unknown): TaskConfiguration {
  const shared = sharedWorkflowConfiguration.safeParse(raw);
  const typeForms = shared.success ? undefined : typeFormConfiguration.safeParse(raw);
  const project = shared.data ?? typeForms?.data;
  if (project) {
    const workflow = placeStatuses(
      project.workflow,
      project.statuses.map((status) => status.id),
    );
    return {
      fields: project.fields,
      statuses: project.statuses,
      // Every type starts with its own copy of the workflow the project shared.
      types: project.types.map(({ id, name, icon, color }) => ({
        id, name, icon, color, workflow: structuredClone(workflow),
      })),
      forms: shared.data?.forms ?? migrateForms(typeForms?.data?.types ?? []),
    };
  }
  const old = typeWorkflowConfiguration.parse(raw);
  return {
    fields: old.fields,
    statuses: old.statuses,
    types: old.types.map(({ id, name, icon, color, workflow: { statusIds, ...workflow } }) => ({
      id, name, icon, color, workflow: placeStatuses(workflow, statusIds),
    })),
    forms: migrateForms(old.types),
  };
}

const formField = taskFormSchema.shape.fields.element.strip();
const ruledForm = taskFormSchema.extend({
  fields: z.array(taskFormSchema.shape.fields.element.extend({
    visibleWhen: ruleSchema.nullable().optional(),
    requiredWhen: ruleSchema.nullable().optional(),
  })),
});

/** The select and the options a rule compares it with, when it does nothing else. */
function selectRule(rule: Rule): { fieldId: string; options: string[] } | null {
  if (!("mode" in rule))
    return rule.operator === "eq" && typeof rule.value === "string"
      ? { fieldId: rule.fieldId, options: [rule.value] }
      : null;
  const parts = rule.rules.map(selectRule);
  const [first] = parts;
  if (!first || (rule.mode === "and" && parts.length > 1)) return null;
  return parts.every((part) => part?.fieldId === first.fieldId)
    ? { ...first, options: [...new Set(parts.flatMap((part) => part!.options))] }
    : null;
}

/** Fields used to carry rules. One that compares a select becomes a condition below it. */
function migrateRules(raw: unknown, selects: ReadonlySet<string>): unknown {
  const parsed = ruledForm.safeParse(raw);
  if (!parsed.success) return raw;
  const { fields, layout, conditions, ...form } = parsed.data;
  const blocks: FormBlock[] = structuredClone(layout);
  const placed = new Set(fields.map((field) => field.fieldId));
  const added = [...conditions];
  for (const { fieldId, visibleWhen } of fields) {
    const target = visibleWhen ? selectRule(visibleWhen) : null;
    if (!target || target.fieldId === fieldId || !selects.has(target.fieldId) ||
        !placed.has(target.fieldId)) continue;
    for (const block of blocks)
      for (const row of blockRows(block)) if (row.includes(fieldId)) row.splice(row.indexOf(fieldId), 1);
    added.push({
      id: "condition_" + added.length, ...target, layout: [{ kind: "row", fieldIds: [fieldId] }],
    });
  }
  return {
    ...form,
    fields: fields.map((field) => formField.parse(field)),
    layout: blocks.flatMap((block): FormBlock[] => {
      const rows = blockRows(block).filter((row) => row.length);
      if (!rows.length) return [];
      return [block.kind === "row" ? block : { ...block, rows }];
    }),
    conditions: added,
  };
}

const withForms = z.looseObject({
  fields: z.array(z.looseObject({ id: z.string(), type: z.string() })),
  forms: z.array(z.unknown()),
});

function migrateFormRules(raw: unknown): unknown {
  const config = withForms.safeParse(raw);
  if (!config.success) return raw;
  const selects = new Set(
    config.data.fields.filter((field) => field.type === "select").map((field) => field.id),
  );
  return { ...config.data, forms: config.data.forms.map((form) => migrateRules(form, selects)) };
}

/** Forms keep asking for what the create dialog used to add to all of them. */
function addBuiltinFields(config: TaskConfiguration): TaskConfiguration {
  const existing = new Set(config.fields.map((field) => field.id));
  const missing = builtinFields().filter((field) => !existing.has(field.id));
  const ids = missing.map((field) => field.id).filter((id) => taskFieldIds.includes(id));
  return {
    ...config,
    fields: [...missing, ...config.fields],
    forms: config.forms.map((form) => withFields(form, ids)),
  };
}

const isCurrent = (value: unknown) => {
  const config = configurationSchema.safeParse(value);
  return config.success &&
    builtinFields().every(({ id }) => config.data.fields.some((field) => field.id === id));
};

/** Converts saved drafts and revisions before database validation. */
export function migrateWorkflows(raw: unknown): { data: unknown; changed: number } {
  if (!raw || typeof raw !== "object" || !("projectConfigurations" in raw) ||
      !Array.isArray(raw.projectConfigurations)) return { data: raw, changed: 0 };
  const data = structuredClone(raw);
  let changed = 0;
  for (const entry of data.projectConfigurations as {
    draft: unknown;
    revisions: { config: unknown }[];
  }[]) {
    const convert = (value: unknown) => {
      if (isCurrent(value)) return value;
      const ruled = migrateFormRules(value);
      const current = configurationSchema.safeParse(ruled);
      changed++;
      return addBuiltinFields(current.data ?? migrateConfiguration(ruled));
    };
    if (entry.draft) entry.draft = convert(entry.draft);
    for (const revision of entry.revisions) revision.config = convert(revision.config);
  }
  return { data, changed };
}
