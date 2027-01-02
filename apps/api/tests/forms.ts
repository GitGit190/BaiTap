import { newFormField, newTaskForm, type CustomField } from "@colen/shared";

/** A form of the default "task" type with one row per custom field. */
export function formWith(...fieldIds: string[]) {
  const form = newTaskForm("details", "Details", "task");
  form.fields.push(...fieldIds.map(newFormField));
  form.layout.push(
    ...fieldIds.map((id) => ({ kind: "row" as const, fieldIds: [id] })),
  );
  return form;
}

export const customField = (id: string, type: CustomField["type"]): CustomField => ({
  id,
  name: id,
  type,
  options: [],
  defaultValue: null,
  required: false,
  readOnly: false,
  visibleWhen: null,
  requiredWhen: null,
});
