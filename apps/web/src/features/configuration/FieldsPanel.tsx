"use client";
import { useState } from "react";
import { TrashIcon } from "@radix-ui/react-icons";
import { type CustomField } from "@colen/shared";
import { Choice } from "@/components/ui/Controls";
import { Modal } from "@/components/ui/Modal";
import { useConfigurationEditor, newId } from "./ConfigurationProvider";
import { FieldTypeIcon, useFieldTypeOptions } from "./FieldTypeIcon";
import { InlineCreate } from "./InlineCreate";
import { InlineName } from "./InlineName";
import { IconTooltip } from "./IconTooltip";
import styles from "./configuration.module.css";

export function FieldsPanel() {
  const { t, config, update } = useConfigurationEditor();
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
              <FieldTypeIcon type={field.type} />
              <InlineName target={{ kind: "field", id: field.id }} value={field.name}
                onChange={(name) => update((draft) => {
                  draft.fields.find((entry) => entry.id === field.id)!.name = name;
                })} />
              <FieldTypeChoice value={field.type} fieldId={field.id} onChange={(type) => {
                update((draft) => {
                  const current = draft.fields.find((entry) => entry.id === field.id)!;
                  current.type = type;
                  current.defaultValue = null;
                });
              }} />
              <IconTooltip label={t("remove")}>
                <button type="button" aria-label={t("remove") + " · " + field.name}
                  onClick={() => setRemoving(field)}><TrashIcon aria-hidden /></button>
              </IconTooltip>
            </div>
          </li>
        ))}
      </ul>
      <InlineCreate label={t("addField")} placeholder={t("fieldName")} onCreate={(name) => {
        const id = newId();
        update((draft) => {
          draft.fields.push({
            id, name, type: newType, options: [], defaultValue: null,
            required: false, readOnly: false, visibleWhen: null, requiredWhen: null,
          });
        });
        setNewType("text");
      }}>
        <FieldTypeChoice value={newType} onChange={setNewType} />
      </InlineCreate>
      {removing && <Modal title={t("remove") + " · " + removing.name} close={() => setRemoving(undefined)}>
        <button className="secondary destructive" onClick={() => {
          update((draft) => {
            draft.fields = draft.fields.filter((field) => field.id !== removing.id);
            for (const type of draft.types)
              for (const group of type.form)
                group.rows = group.rows.map((row) => row.filter((id) => id !== removing.id))
                  .filter((row) => row.length);
            for (const edge of draft.workflow.transitions)
              edge.requiredFieldIds = edge.requiredFieldIds.filter((id) => id !== removing.id);
          });
          setRemoving(undefined);
        }}>{t("remove")}</button>
      </Modal>}
    </section>
  );
}

export function FieldTypeChoice({ value, fieldId, onChange }: {
  value: CustomField["type"]; fieldId?: string; onChange: (type: CustomField["type"]) => void;
}) {
  const { t, setImpactTarget } = useConfigurationEditor();
  const options = useFieldTypeOptions();
  return <div onFocusCapture={() => {
    if (fieldId) setImpactTarget({ kind: "field", id: fieldId });
  }} onBlurCapture={(event) => {
    const next = event.relatedTarget;
    if (next instanceof HTMLElement && (event.currentTarget.contains(next) ||
      next.closest("[data-radix-popper-content-wrapper]"))) return;
    if (fieldId) setImpactTarget(null);
  }}>
    <Choice label={t("type")} externalLabel value={value} options={options}
      onChange={(type) => onChange(type as CustomField["type"])} />
  </div>;
}
