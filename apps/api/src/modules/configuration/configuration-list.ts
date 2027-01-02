import {
  fieldAccepts,
  fieldOnAnyForm,
  fieldValueSchema,
  priorities,
  PRIORITY_FIELD_ID,
  taskValues,
  type TaskRecord,
  type TaskConfiguration,
  type FieldValue,
} from "@colen/shared";
import { ensure, find } from "../../hooks/authorize";
import type { z } from "zod";
import type { listQuery } from "../tasks/tasks.repository";

export function configuredList(
  tasks: TaskRecord[],
  config: TaskConfiguration | null,
  query: Partial<z.infer<typeof listQuery>>,
  users: { id: string; displayName: string }[] = [],
) {
  if (!query.customFieldId && !query.sortFieldId && !query.statusId)
    return tasks;
  ensure(config, 422, "CONFIGURATION_NOT_ACTIVE");
  let result = tasks;
  if (query.statusId) {
    find(config.statuses.find((item) => item.id === query.statusId));
    result = result.filter(
      (task) => task.configured?.statusId === query.statusId,
    );
  }
  if (query.customFieldId) {
    const field = find(
      config.fields.find((item) => item.id === query.customFieldId),
    );
    let raw: unknown;
    try {
      raw = JSON.parse(query.customValue ?? "null");
    } catch {
      ensure(false, 422, "INVALID_CUSTOM_FILTER");
    }
    const parsed = fieldValueSchema.safeParse(raw);
    ensure(
      parsed.success && fieldAccepts(fieldOnAnyForm(config, field), parsed.data),
      422,
      "INVALID_CUSTOM_FILTER",
    );
    const value = parsed.data;
    result = result.filter((task) => {
      const stored = taskValues(task)[field.id] ?? null;
      const actual = field.type === "checkbox" ? stored === true : stored;
      switch (query.customOperator ?? "eq") {
        case "eq":
          return JSON.stringify(actual) === JSON.stringify(value);
        case "contains":
          return Array.isArray(actual)
            ? (Array.isArray(value) ? value : [String(value)]).every((item) => actual.includes(item))
            : typeof actual === "string" &&
                actual.toLowerCase().includes(String(value).toLowerCase());
        case "gt":
          return actual !== null && compare(actual, value) > 0;
        case "lt":
          return actual !== null && compare(actual, value) < 0;
      }
    });
  }
  if (query.sortFieldId) {
    const field = find(config.fields.find((item) => item.id === query.sortFieldId));
    // People are listed by name, so they are sorted by name too.
    const names = new Map(
      field.type === "userPicker" ? users.map((user) => [user.id, user.displayName]) : [],
    );
    const sortValue = (task: TaskRecord) => {
      const value = taskValues(task)[id] ?? null;
      if (field.id === PRIORITY_FIELD_ID)
        return priorities.indexOf(task.priority);
      // An unticked checkbox reads the same as one nobody touched.
      if (field.type === "checkbox") return value === true ? 1 : 0;
      return typeof value === "string" ? (names.get(value) ?? value) : value;
    };
    const id = query.sortFieldId;
    result = [...result].sort((a, b) => {
      const x = sortValue(a), y = sortValue(b);
      if (x === null || y === null)
        return x === y ? a.id.localeCompare(b.id) : x === null ? 1 : -1;
      return (
        compare(x, y) * (query.sortDirection === "desc" ? -1 : 1) ||
        a.id.localeCompare(b.id)
      );
    });
  }
  return result;
}
function compare(a: FieldValue, b: FieldValue) {
  if (a === null || b === null) return 0;
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a).localeCompare(String(b), undefined, {
    numeric: true,
    sensitivity: "base",
  });
}
