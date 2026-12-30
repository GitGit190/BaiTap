import {
  fieldAccepts,
  fieldValueSchema,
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
      parsed.success && fieldAccepts(field, parsed.data),
      422,
      "INVALID_CUSTOM_FILTER",
    );
    const value = parsed.data;
    result = result.filter((task) => {
      const actual = task.configured?.values[field.id] ?? null;
      switch (query.customOperator ?? "eq") {
        case "eq":
          return JSON.stringify(actual) === JSON.stringify(value);
        case "contains":
          return Array.isArray(actual)
            ? actual.includes(String(value))
            : typeof actual === "string" &&
                actual.toLowerCase().includes(String(value).toLowerCase());
        case "gt":
          return compare(actual, value) > 0;
        case "lt":
          return compare(actual, value) < 0;
      }
    });
  }
  if (query.sortFieldId) {
    find(config.fields.find((item) => item.id === query.sortFieldId));
    const id = query.sortFieldId;
    result = [...result].sort((a, b) => {
      const x = a.configured?.values[id] ?? null,
        y = b.configured?.values[id] ?? null;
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
