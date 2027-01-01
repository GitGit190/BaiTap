import { z } from "zod";
import {
  configurationSchema,
  taskTypeSchema,
  workflowSchema,
  type TaskConfiguration,
  type TaskWorkflow,
} from "@colen/shared";

const oldWorkflow = workflowSchema.extend({ statusIds: z.array(z.string()).min(1) });
const oldConfiguration = configurationSchema.omit({ workflow: true }).extend({
  types: z.array(taskTypeSchema.extend({ workflow: oldWorkflow })).min(1),
});

function migrateConfiguration(raw: unknown, conflicts: { count: number }): TaskConfiguration {
  const current = configurationSchema.safeParse(raw);
  if (current.success) return current.data;
  const old = oldConfiguration.parse(raw);
  const first = old.types[0].workflow;
  const workflow: TaskWorkflow = {
    initialStatusId: first.initialStatusId,
    positions: {},
    transitions: [],
  };
  const pairs = new Map<string, string>();
  const ids = new Set<string>();
  for (const type of old.types) {
    for (const [id, position] of Object.entries(type.workflow.positions))
      workflow.positions[id] ??= position;
    for (const edge of type.workflow.transitions) {
      const pair = edge.from + ":" + edge.to;
      const rule = JSON.stringify([edge.requiredFieldIds, edge.condition, edge.actor]);
      if (pairs.has(pair)) {
        if (pairs.get(pair) !== rule) conflicts.count++;
        continue;
      }
      pairs.set(pair, rule);
      let id = edge.id;
      for (let index = 1; ids.has(id); index++) id = "transition_" + index;
      ids.add(id);
      workflow.transitions.push({ ...edge, id });
    }
  }
  return {
    fields: old.fields,
    statuses: old.statuses,
    types: old.types.map(({ id, name, icon, color, form }) => ({
      id, name, icon, color, form,
    })),
    workflow,
  };
}

/** Converts saved drafts and revisions before database validation. */
export function migrateWorkflows(raw: unknown): { data: unknown; changed: number; conflicts: number } {
  if (!raw || typeof raw !== "object" || !("projectConfigurations" in raw) ||
      !Array.isArray(raw.projectConfigurations)) return { data: raw, changed: 0, conflicts: 0 };
  const data = structuredClone(raw);
  let changed = 0;
  const conflicts = { count: 0 };
  for (const entry of data.projectConfigurations as {
    draft: unknown;
    revisions: { config: unknown }[];
  }[]) {
    const convert = (value: unknown) => {
      if (configurationSchema.safeParse(value).success) return value;
      const config = migrateConfiguration(value, conflicts);
      changed++;
      return config;
    };
    if (entry.draft) entry.draft = convert(entry.draft);
    for (const revision of entry.revisions) revision.config = convert(revision.config);
  }
  return { data, changed, conflicts: conflicts.count };
}
