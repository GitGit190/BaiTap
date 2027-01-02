"use client";
import { useState } from "react";
import { TrashIcon } from "@radix-ui/react-icons";
import { builtinFieldIds, newCustomField, type CustomField } from "@colen/shared";
import { fieldName } from "./builtin-fields";
import { Modal } from "@/components/ui/Modal";
import { useConfigurationEditor, newId } from "./ConfigurationProvider";
import { FieldTypePicker } from "./FieldTypePicker";
import { InlineCreate } from "./InlineCreate";
import { InlineName } from "./InlineName";
import { IconTooltip } from "./IconTooltip";
import styles from "./configuration.module.css";

export function FieldsPanel() {
  const { t, config, update, usedFieldIds } = useConfigurationEditor();
  const [newType, setNewType] = useState<CustomField["type"]>("text");
  const [removing, setRemoving] = useState<CustomField>();
  return (
    <section className={styles.section}>
      <h2>{t("fields")}</h2>
      <p>{t("fieldDescription")}</p>
      <ul className={styles.list}>
        {config.fields.map((field) => (
          <li key={field.id}>
            <div className={styles.row}>
              <FieldTypePicker value={field.type} fieldId={field.id} onChange={(type) => {
                update((draft) => {
                  const current = draft.fields.find((entry) => entry.id === field.id)!;
                  current.type = type;
                  current.defaultValue = null;
                });
              }} />
              <InlineName target={{ kind: "field", id: field.id }} value={fieldName(field, t)}
                onChange={(name) => update((draft) => {
                  draft.fields.find((entry) => entry.id === field.id)!.name = name;
                })} />
              <IconTooltip label={t(builtinFieldIds.includes(field.id) ? "builtinField" : usedFieldIds.includes(field.id) ? "fieldInUse" : "remove")}>
                <span tabIndex={usedFieldIds.includes(field.id) ? 0 : undefined}>
                  <button type="button" aria-label={t("remove") + " · " + fieldName(field, t)}
                    disabled={usedFieldIds.includes(field.id)}
                    onClick={() => setRemoving(field)}><TrashIcon aria-hidden /></button>
                </span>
              </IconTooltip>
            </div>
          </li>
        ))}
      </ul>
      <InlineCreate label={t("addField")} placeholder={t("fieldName")} onCreate={(name) => {
        const id = newId();
        update((draft) => {
          draft.fields.push(newCustomField(id, name, newType));
        });
        setNewType("text");
      }}>
        <FieldTypePicker value={newType} onChange={setNewType} />
      </InlineCreate>
      {removing && <Modal title={t("remove") + " · " + removing.name} close={() => setRemoving(undefined)}>
        <button className="secondary destructive" onClick={() => {
          if (usedFieldIds.includes(removing.id)) return;
          update((draft) => {
            draft.fields = draft.fields.filter((field) => field.id !== removing.id);
          });
          setRemoving(undefined);
        }}>{t("remove")}</button>
      </Modal>}
    </section>
  );
}
