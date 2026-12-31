"use client";
import { useState } from "react";
import { GearIcon, TextIcon } from "@radix-ui/react-icons";
import { fieldTypes, type CustomField } from "@colen/shared";
import { Choice } from "@/components/ui/Controls";
import { useConfigurationEditor, newId } from "./ConfigurationProvider";
import { FieldDetails } from "./FieldDetails";
import { InlineCreate } from "./InlineCreate";
import { IconTooltip } from "./IconTooltip";
import styles from "./configuration.module.css";

export function FieldsPanel() {
  const { t, config, update, fieldId, setFieldId } = useConfigurationEditor();
  const [editing, setEditing] = useState("");
  const [newType, setNewType] = useState<CustomField["type"]>("text");
  return (
    <section className={styles.section}>
      <h2>{t("fields")}</h2>
      <p>{t("fieldDescription")}</p>
      <ul className={styles.list}>
        {config.fields.map((field) => (
          <li key={field.id}>
            <div className={styles.row}>
              <TextIcon aria-hidden="true" />
              <input
                className={styles.inlineName}
                aria-label={t("fieldName")}
                value={field.name}
                maxLength={100}
                onChange={(event) =>
                  update((draft) => {
                    draft.fields.find((item) => item.id === field.id)!.name =
                      event.target.value;
                  })
                }
              />
              <IconTooltip label={t("fieldDetails")}>
                <button
                  type="button"
                  aria-label={t("fieldDetails") + " · " + field.name}
                  aria-expanded={editing === field.id}
                  onClick={() => {
                    setFieldId(field.id);
                    setEditing(editing === field.id ? "" : field.id);
                  }}
                >
                  <GearIcon aria-hidden="true" />
                </button>
              </IconTooltip>
            </div>
            {editing === field.id && fieldId === field.id && (
              <div className={styles.details}>
                <FieldDetails />
              </div>
            )}
          </li>
        ))}
      </ul>
      <InlineCreate
        label={t("addField")}
        placeholder={t("fieldName")}
        onCreate={(name) => {
          const id = newId();
          update((draft) => {
            draft.fields.push({
              id,
              name,
              type: newType,
              options: [],
              defaultValue: null,
              required: false,
              readOnly: false,
              visibleWhen: null,
              requiredWhen: null,
            });
          });
          setFieldId(id);
          setEditing(id);
          setNewType("text");
        }}
      >
        <Choice
          label={t("type")}
          externalLabel
          value={newType}
          options={fieldTypes.map((value) => ({ value, label: t(value) }))}
          onChange={(value) => setNewType(value as CustomField["type"])}
        />
      </InlineCreate>
    </section>
  );
}
