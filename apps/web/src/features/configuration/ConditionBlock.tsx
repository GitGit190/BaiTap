"use client";
import { useState, type ReactNode } from "react";
import { Popover } from "radix-ui";
import { ChevronDownIcon, ChevronRightIcon, Cross2Icon } from "@radix-ui/react-icons";
import type { CustomField, FormCondition } from "@colen/shared";
import { Check } from "@/components/ui/Controls";
import { useFieldOptions } from "./builtin-fields";
import { useConfigurationEditor } from "./ConfigurationProvider";
import styles from "./form-editor.module.css";

/** The fields and groups a form shows for some options of the select above them. */
export function ConditionBlock({ condition, field, name, onOptionsChange, onRemove, children }: {
  condition: FormCondition;
  /** The select, with the options of this form. */
  field: CustomField;
  name: string;
  onOptionsChange: (options: string[]) => void;
  onRemove: () => void;
  children: ReactNode;
}) {
  const { t } = useConfigurationEditor();
  const [open, setOpen] = useState(true);
  const options = useFieldOptions()(field);
  const chosen = options.filter((option) => condition.options.includes(option.value));
  const Chevron = open ? ChevronDownIcon : ChevronRightIcon;
  return <section className={styles.condition} aria-label={t("condition") + " · " + name}>
    <header className={styles.conditionHeader}>
      <button type="button" className="icon-button" aria-expanded={open}
        aria-label={t("toggleCondition") + " · " + name} onClick={() => setOpen(!open)}><Chevron /></button>
      <span>{t("showWhenAnswer", { name })}</span>
      <Popover.Root>
        <Popover.Trigger className={styles.conditionOptions} data-empty={!chosen.length}
          aria-label={t("conditionOptions") + " · " + name}>
          <span>{chosen.map((option) => option.label).join(", ") || t("chooseOptions")}</span>
          <ChevronDownIcon aria-hidden />
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content className={styles.conditionMenu} sideOffset={4} align="start"
            aria-label={t("conditionOptions") + " · " + name}>
            {options.map((option) => <Check key={option.value}
              label={<span className={styles.optionLabel}>{"icon" in option && option.icon}{option.label}</span>}
              checked={condition.options.includes(option.value)}
              onChange={(checked) => onOptionsChange(options
                .map((item) => item.value)
                .filter((value) => value === option.value ? checked : condition.options.includes(value)))} />)}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      <button type="button" className="icon-button" aria-label={t("removeCondition") + " · " + name}
        onClick={onRemove}><Cross2Icon /></button>
    </header>
    {open && children}
  </section>;
}
