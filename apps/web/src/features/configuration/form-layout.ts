import type { ConfigTaskType } from "@colen/shared";

export type FormLayout = ConfigTaskType["form"];
export type FieldLocation = {
  groupId: string;
  rowIndex: number;
  columnIndex?: number;
};

export function moveFormField(
  layout: FormLayout,
  fieldId: string,
  location: FieldLocation,
): FormLayout {
  const next = structuredClone(layout);
  const group = next.find((item) => item.id === location.groupId);
  if (!group || location.rowIndex < 0 || location.rowIndex > group.rows.length)
    return layout;

  // Keep empty rows until insertion so target indexes refer to the original layout.
  for (const item of next)
    item.rows = item.rows.map((row) => row.filter((id) => id !== fieldId));

  if (location.columnIndex === undefined) {
    group.rows.splice(location.rowIndex, 0, [fieldId]);
  } else {
    const row = group.rows[location.rowIndex];
    if (!row || row.length >= 4) return layout;
    const original = layout.find((item) => item.id === location.groupId)!.rows[location.rowIndex];
    const preceding = original.slice(0, location.columnIndex).filter((id) => id !== fieldId).length;
    row.splice(preceding, 0, fieldId);
  }

  for (const item of next) item.rows = item.rows.filter((row) => row.length);
  return next;
}

export function removeFormField(layout: FormLayout, fieldId: string): FormLayout {
  return layout.map((group) => ({
    ...group,
    rows: group.rows
      .map((row) => row.filter((id) => id !== fieldId))
      .filter((row) => row.length),
  }));
}
