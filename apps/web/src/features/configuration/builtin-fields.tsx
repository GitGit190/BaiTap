"use client";
import { useTranslations } from "next-intl";
import {
  builtinFields, PRIORITY_FIELD_ID, type CustomField, type TaskCard,
} from "@colen/shared";
import { PriorityIcon } from "../tasks/Priority";

const builtin = builtinFields();

/** Built-in fields follow the language of the interface until an admin renames them. */
export function fieldName(field: Pick<CustomField, "id" | "name">, t: (key: string) => string) {
  const original = builtin.find((item) => item.id === field.id);
  return original?.name === field.name ? t(field.id) : field.name;
}

/** The choices of a field. Priorities are translated and carry their icon. */
export function useFieldOptions() {
  const t = useTranslations("tasks");
  return (field: Pick<CustomField, "id" | "options">) =>
    field.options.map((value) => field.id === PRIORITY_FIELD_ID
      ? { value, label: t(value), icon: <PriorityIcon value={value as TaskCard["priority"]} /> }
      : { value, label: value });
}
