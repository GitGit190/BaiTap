import type { FieldValue } from "@colen/shared";

/** Reads a filter value from the URL. A multiple choice value is stored as a list of one. */
export function parseFilter(raw?: string): FieldValue {
  try {
    const value: unknown = JSON.parse(raw ?? "null");
    const single: unknown = Array.isArray(value) ? value[0] : value;
    return typeof single === "string" || typeof single === "number" || typeof single === "boolean"
      ? single
      : null;
  } catch {
    return null;
  }
}

/** Sorting a column goes from ascending to descending and back to the default order. */
export function nextSort(query: Record<string, string>, fieldId: string) {
  if (query.sortFieldId !== fieldId) return { sortFieldId: fieldId, sortDirection: "asc" };
  return query.sortDirection === "desc"
    ? { sortFieldId: "", sortDirection: "" }
    : { sortFieldId: fieldId, sortDirection: "desc" };
}
