"use client";
import { useState } from "react";
import { isEmptyValue, PRIORITY_FIELD_ID, type CustomField, type FieldValue } from "@colen/shared";
import { FieldControl } from "./ConfiguredFields";
import { useConfigurationEditor } from "./ConfigurationProvider";
import styles from "./form-editor.module.css";

/** Edits the value a form fills in, with the same input people see when they create a work item. */
export function DefaultValueField({ field, name, value, onCommit }: {
  field: CustomField;
  name: string;
  value: FieldValue;
  onCommit: (value: FieldValue) => void;
}) {
  const { t } = useConfigurationEditor();
  const [draft, setDraft] = useState<{ value: FieldValue }>();
  const [clears, setClears] = useState(0);
  const label = t("defaultValue") + " · " + name;
  // Typed values commit on blur, when the configuration saves.
  const typed = ["text", "textarea", "number", "date"].includes(field.type) ||
    (field.type !== "checkbox" && !field.options.length);
  return <div className={styles.defaultField} onBlur={(event) => {
    // Moving to the toolbar of the text editor is still editing.
    if (event.currentTarget.contains(event.relatedTarget)) return;
    if (draft) onCommit(draft.value);
    setDraft(undefined);
  }}>
    <span>{t("defaultValue")}</span>
    <FieldControl key={clears} field={field} people={[]} disabled={false}
      control={{ "aria-label": label }} value={draft ? draft.value : value}
      onChange={(next) => {
        // Blank text and an unticked checkbox mean there is no default.
        const result = next === false || (typeof next === "string" && isEmptyValue(next)) ? null : next;
        if (typed) setDraft({ value: result });
        else onCommit(result);
      }} />
    {!isEmptyValue(value) && field.type !== "checkbox" && field.id !== PRIORITY_FIELD_ID &&
      <button className="secondary" aria-label={t("clearDefault") + " · " + name} onClick={() => {
        setDraft(undefined);
        setClears(clears + 1);
        onCommit(null);
      }}>{t("clearDefault")}</button>}
  </div>;
}
