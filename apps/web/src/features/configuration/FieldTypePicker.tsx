"use client";
import { Popover } from "radix-ui";
import { CheckIcon } from "@radix-ui/react-icons";
import { fieldTypes, type CustomField } from "@colen/shared";
import { FieldTypeIcon } from "./FieldTypeIcon";
import { useConfigurationEditor } from "./ConfigurationProvider";
import { IconTooltip } from "./IconTooltip";
import styles from "./configuration.module.css";

export function FieldTypePicker({ value, fieldId, onChange }: {
  value: CustomField["type"];
  fieldId?: string;
  onChange: (type: CustomField["type"]) => void;
}) {
  const { t, setImpactTarget } = useConfigurationEditor();
  return <Popover.Root onOpenChange={(open) => {
    if (fieldId) setImpactTarget(open ? { kind: "field", id: fieldId } : null);
  }}>
    <IconTooltip label={t("changeFieldType") + " · " + t(value)}>
      <Popover.Trigger asChild>
        <button type="button" className={styles.fieldTypeTrigger}
          aria-label={t("changeFieldType") + " · " + t(value)}>
          <FieldTypeIcon type={value} />
        </button>
      </Popover.Trigger>
    </IconTooltip>
    <Popover.Portal>
      <Popover.Content className={styles.pickerPopover} sideOffset={6} aria-label={t("type")}>
        <div className={styles.fieldTypeOptions}>
          {fieldTypes.map((type) => <Popover.Close asChild key={type}>
            <button type="button" aria-pressed={value === type}
              onClick={() => { if (value !== type) onChange(type); }}>
              <FieldTypeIcon type={type} />
              <span>{t(type)}</span>
              {value === type && <CheckIcon aria-hidden />}
            </button>
          </Popover.Close>)}
        </div>
      </Popover.Content>
    </Popover.Portal>
  </Popover.Root>;
}
