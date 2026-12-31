"use client";
import { useState } from "react";
import { GearIcon } from "@radix-ui/react-icons";
import { type CustomField } from "@colen/shared";
import { Choice } from "@/components/ui/Controls";
import { useConfigurationEditor, newId } from "./ConfigurationProvider";
import { FieldDetails } from "./FieldDetails";
import { FieldTypeIcon, useFieldTypeOptions } from "./FieldTypeIcon";
import { InlineCreate } from "./InlineCreate";
import { IconTooltip } from "./IconTooltip";
import { InlineName } from "./InlineName";
import styles from "./configuration.module.css";

export function FieldsPanel() {
  const { t, config, update, fieldId, setFieldId, setImpactTarget } =
    useConfigurationEditor();
  const fieldOptions = useFieldTypeOptions();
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
              <FieldTypeIcon type={field.type} />
              <InlineName
                target={{ kind: "field", id: field.id }}
                value={field.name}
                onChange={(name) =>
                  update((draft) => {
                    draft.fields.find((entry) => entry.id === field.id)!.name =
                      name;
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
                    setImpactTarget(
                      editing === field.id
                        ? null
                        : { kind: "field", id: field.id },
                    );
                  }}
                >
                  <GearIcon aria-hidden="true" />
                </button>
              </IconTooltip>
            </div>
            {editing === field.id && fieldId === field.id && (
              <div
                className={styles.details}
                onFocusCapture={() =>
                  setImpactTarget({ kind: "field", id: field.id })
                }
                onBlurCapture={(event) => {
                  const next = event.relatedTarget;
                  if (
                    next instanceof HTMLElement &&
                    (event.currentTarget.contains(next) ||
                      next.closest("[data-radix-popper-content-wrapper]"))
                  )
                    return;
                  setImpactTarget(null);
                }}
              >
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
          setImpactTarget({ kind: "field", id });
          setNewType("text");
        }}
      >
        <Choice
          label={t("type")}
          externalLabel
          value={newType}
          options={fieldOptions}
          onChange={(value) => setNewType(value as CustomField["type"])}
        />
      </InlineCreate>
    </section>
  );
}
