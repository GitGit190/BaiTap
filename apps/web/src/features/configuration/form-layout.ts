import {
  blockRows,
  FORM_ROW_LIMIT,
  layoutFieldIds,
  releaseCondition,
  newFormField,
  systemFieldIds,
  type FormBlock,
  type FormField,
  type TaskForm,
} from "@colen/shared";

/** Without a groupId the block index points at the condition, or at the form itself. */
export type FieldLocation = {
  conditionId?: string;
  groupId?: string;
  /** Index of a block on the form, or of a row inside the group. */
  index: number;
  /** Joins the existing row at this column instead of adding a new row. */
  columnIndex?: number;
};

const withRows = (block: FormBlock, rows: string[][]): FormBlock =>
  block.kind === "row"
    ? { ...block, fieldIds: rows[0] ?? [] }
    : { ...block, rows };

const withoutFields = (block: FormBlock, ids: ReadonlySet<string>) =>
  withRows(
    block,
    blockRows(block).map((row) => row.filter((id) => !ids.has(id))),
  );

/** Drops empty rows and groups that lost their last field. */
const prune = (layout: FormBlock[]): FormBlock[] =>
  layout
    .map((block) =>
      block.kind === "row"
        ? block
        : { ...block, rows: block.rows.filter((row) => row.length) },
    )
    .filter((block) => blockRows(block).some((row) => row.length));

const insertAt = <T>(items: T[], index: number, item: T): T[] => [
  ...items.slice(0, index),
  item,
  ...items.slice(index),
];

/** Edits every list of blocks: the one of the form and those of its conditions. */
const mapLayouts = (
  form: TaskForm,
  edit: (layout: FormBlock[], conditionId?: string) => FormBlock[],
): TaskForm => ({
  ...form,
  layout: edit(form.layout),
  conditions: form.conditions.map((condition) => ({
    ...condition,
    layout: edit(condition.layout, condition.id),
  })),
});

const layoutOf = (form: TaskForm, conditionId?: string): FormBlock[] | undefined =>
  conditionId === undefined
    ? form.layout
    : form.conditions.find((condition) => condition.id === conditionId)?.layout;

/** The title and summary always show, and no field can depend on itself. */
function fitsCondition(form: TaskForm, conditionId: string | undefined, ids: ReadonlySet<string>) {
  if (conditionId === undefined) return true;
  if (systemFieldIds.some((id) => ids.has(id))) return false;
  let current: string | undefined = conditionId;
  while (current !== undefined) {
    const condition = form.conditions.find((item) => item.id === current);
    if (!condition || ids.has(condition.fieldId)) return false;
    current = form.conditions.find((item) =>
      item.layout.some((block) => blockRows(block).flat().includes(condition.fieldId)))?.id;
  }
  return true;
}

/** Places a new field or moves an existing one. Returns the same form when it does not fit. */
export function placeFormField(
  form: TaskForm,
  fieldId: string,
  { conditionId, groupId, index, columnIndex }: FieldLocation,
): TaskForm {
  const ids = new Set([fieldId]);
  const source = layoutOf(form, conditionId);
  if (!source || !fitsCondition(form, conditionId, ids)) return form;
  // Empty rows stay until the insertion, so indexes still refer to the original layout.
  let layout = source.map((block) => withoutFields(block, ids));

  const join = (row: string[] | undefined, original: string[] | undefined) => {
    if (!row || !original || row.length >= FORM_ROW_LIMIT) return null;
    const column = original
      .slice(0, columnIndex)
      .filter((id) => id !== fieldId).length;
    return insertAt(row, column, fieldId);
  };

  if (groupId === undefined) {
    if (index < 0 || index > layout.length) return form;
    if (columnIndex === undefined) {
      layout = insertAt(layout, index, { kind: "row", fieldIds: [fieldId] });
    } else {
      const block = layout[index];
      const original = source[index];
      if (block?.kind !== "row" || original?.kind !== "row") return form;
      const row = join(block.fieldIds, original.fieldIds);
      if (!row) return form;
      layout[index] = { kind: "row", fieldIds: row };
    }
  } else {
    const position = layout.findIndex(
      (block) => block.kind === "group" && block.id === groupId,
    );
    const group = layout[position];
    const original = source[position];
    if (group?.kind !== "group" || original?.kind !== "group") return form;
    if (index < 0 || index > group.rows.length) return form;
    if (columnIndex === undefined) {
      layout[position] = {
        ...group,
        rows: insertAt(group.rows, index, [fieldId]),
      };
    } else {
      const row = join(group.rows[index], original.rows[index]);
      if (!row) return form;
      layout[position] = { ...group, rows: group.rows.with(index, row) };
    }
  }
  const known = form.fields.some((field) => field.fieldId === fieldId);
  return {
    ...mapLayouts(form, (blocks, id) =>
      prune(id === conditionId ? layout : blocks.map((block) => withoutFields(block, ids)))),
    fields: known ? form.fields : [...form.fields, newFormField(fieldId)],
  };
}

/** New fields go to the end of the form, outside every group. */
export const appendFormField = (form: TaskForm, fieldId: string) =>
  placeFormField(form, fieldId, { index: form.layout.length });

export function removeFormField(form: TaskForm, fieldId: string): TaskForm {
  if (systemFieldIds.includes(fieldId)) return form;
  const ids = new Set([fieldId]);
  // The fields that depended on this one stay on the form.
  const released = form.conditions
    .filter((condition) => condition.fieldId === fieldId)
    .reduceRight((current, { id }) => releaseCondition(current, id), form);
  return {
    ...mapLayouts(released, (layout) => prune(layout.map((block) => withoutFields(block, ids)))),
    fields: form.fields.filter((field) => field.fieldId !== fieldId),
  };
}

/** Starts an empty condition on a select field. */
export const addCondition = (form: TaskForm, fieldId: string, id: string): TaskForm => ({
  ...form,
  conditions: [...form.conditions, { id, fieldId, options: [], layout: [] }],
});

export const updateConditionOptions = (
  form: TaskForm,
  id: string,
  options: string[],
): TaskForm => ({
  ...form,
  conditions: form.conditions.map((condition) =>
    condition.id === id ? { ...condition, options } : condition),
});

/** Wraps the chosen fields in a new group where the first of them stood. */
export function groupFormFields(
  form: TaskForm,
  fieldIds: ReadonlySet<string>,
  groupId: string,
): TaskForm {
  const chosen = layoutFieldIds(form).filter((id) => fieldIds.has(id));
  if (!chosen.length) return form;
  // Only rows that stand in one list can keep their columns.
  const all = [form.layout, ...form.conditions.map((condition) => condition.layout)]
    .flatMap((layout) => layout.flatMap(blockRows));
  const rows = [...new Set(chosen.map((id) => all.find((row) => row.includes(id))!))]
    .map((row) => row.filter((id) => fieldIds.has(id)));
  const holds = (layout: FormBlock[]) =>
    layout.some((block) => blockRows(block).flat().includes(chosen[0]));
  const conditionId = form.conditions.find((condition) => holds(condition.layout))?.id;
  if (!fitsCondition(form, conditionId, new Set(chosen))) return form;
  return mapLayouts(form, (layout, id) => {
    const rest = layout.map((block) => withoutFields(block, fieldIds));
    if (id !== conditionId) return prune(rest);
    const position = layout.findIndex((block) => holds([block]));
    return prune(insertAt(rest, position, { kind: "group", id: groupId, name: "", rows }));
  });
}

/** Removes the group and keeps its fields in place. */
export const ungroupFormFields = (form: TaskForm, groupId: string): TaskForm =>
  mapLayouts(form, (layout) => layout.flatMap((block): FormBlock[] =>
    block.kind === "group" && block.id === groupId
      ? block.rows.map((fieldIds) => ({ kind: "row", fieldIds }))
      : [block],
  ));

export const renameFormGroup = (form: TaskForm, groupId: string, name: string): TaskForm =>
  mapLayouts(form, (layout) => layout.map((block) =>
    block.kind === "group" && block.id === groupId ? { ...block, name } : block));

/** Moves a whole group to another place on the form or into a condition. */
export function placeFormGroup(
  form: TaskForm,
  groupId: string,
  { conditionId, groupId: inside, index, columnIndex }: FieldLocation,
): TaskForm {
  const isGroup = (block: FormBlock) => block.kind === "group" && block.id === groupId;
  const group = [form.layout, ...form.conditions.map((condition) => condition.layout)]
    .flat().find(isGroup);
  const target = layoutOf(form, conditionId);
  // A group is a block of its own, so it goes neither into a row nor into a group.
  if (!group || !target || inside !== undefined || columnIndex !== undefined) return form;
  if (index < 0 || index > target.length) return form;
  if (!fitsCondition(form, conditionId, new Set(blockRows(group).flat()))) return form;
  return mapLayouts(form, (layout, id) => {
    const rest = layout.filter((block) => !isGroup(block));
    if (id !== conditionId) return rest;
    return insertAt(rest, layout.slice(0, index).filter((block) => !isGroup(block)).length, group);
  });
}

export function moveFormBlock(
  form: TaskForm,
  index: number,
  offset: number,
  conditionId?: string,
): TaskForm {
  const layout = layoutOf(form, conditionId);
  const target = index + offset;
  const block = layout?.[index];
  if (!block || target < 0 || target >= layout.length) return form;
  return mapLayouts(form, (blocks, id) =>
    id === conditionId ? insertAt(blocks.toSpliced(index, 1), target, block) : blocks);
}

export const updateFormField = (
  form: TaskForm,
  fieldId: string,
  patch: Partial<Omit<FormField, "fieldId">>,
): TaskForm => ({
  ...form,
  fields: form.fields.map((field) =>
    field.fieldId === fieldId ? { ...field, ...patch } : field,
  ),
});
