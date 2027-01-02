"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Popover } from "radix-ui";
import { MixerVerticalIcon, TableIcon } from "@radix-ui/react-icons";
import {
  fieldOnAnyForm,
  taskFieldIds,
  type CustomField,
  type FieldValue,
  type Person,
  type TaskConfiguration,
} from "@colen/shared";
import { Check, Choice } from "@/components/ui/Controls";
import { fieldName } from "./builtin-fields";
import { RuleValue } from "./RuleEditor";
import { parseFilter } from "./custom-list";
import styles from "./custom-list.module.css";

type Operator = "eq" | "contains" | "gt" | "lt";
const NONE = "__none";

function operatorsFor(type: CustomField["type"]): Operator[] {
  if (type === "multiSelect") return ["contains"];
  if (type === "text" || type === "textarea") return ["contains", "eq"];
  return type === "number" || type === "date" ? ["eq", "gt", "lt"] : ["eq"];
}

type Props = {
  config: TaskConfiguration;
  people: Person[];
  query: Record<string, string>;
  update: (patch: Record<string, string>) => void;
};

/** Chooses the custom fields shown as extra columns and filters the list by one of them. */
export function CustomListControls(props: Props) {
  const t = useTranslations("configuration");
  const { config, query, update } = props;
  const fields = config.fields;
  if (!fields.length) return null;
  const selected = (query.columns ?? "").split(",").filter((id) => fields.some((field) => field.id === id));
  const filtered = fields.find((field) => field.id === query.customFieldId);
  return <>
    <Popover.Root>
      <Popover.Trigger className="secondary" data-active={!!filtered || undefined}>
        <MixerVerticalIcon aria-hidden /> {t("filter")}{filtered && " · " + fieldName(filtered, t)}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className={styles.popover} sideOffset={6} align="end" aria-label={t("filter")}>
          <FieldFilter {...props} />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
    <Popover.Root>
      <Popover.Trigger className="secondary">
        <TableIcon aria-hidden /> {t("columns")}{selected.length > 0 && " · " + selected.length}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className={styles.popover} sideOffset={6} align="end" aria-label={t("columns")}>
          <div className={styles.columns}>
            {fields.filter((field) => !taskFieldIds.includes(field.id)).map((field) => (
              <Check key={field.id} label={fieldName(field, t)} checked={selected.includes(field.id)}
                onChange={(checked) => {
                  const next = checked ? [...selected, field.id] : selected.filter((id) => id !== field.id);
                  // A hidden column cannot show that the list is sorted by it.
                  const unsort = !checked && query.sortFieldId === field.id;
                  update({
                    columns: next.join(","),
                    ...(unsort ? { sortFieldId: "", sortDirection: "" } : {}),
                  });
                }} />
            ))}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  </>;
}

function FieldFilter({ config, people, query, update }: Props) {
  const t = useTranslations("configuration");
  // Files have no value to compare with.
  const fields = config.fields
    .filter((field) => field.type !== "attachment")
    .map((field) => fieldOnAnyForm(config, field));
  const [fieldId, setFieldId] = useState(query.customFieldId ?? NONE);
  const [operator, setOperator] = useState<Operator>((query.customOperator as Operator) ?? "eq");
  const [value, setValue] = useState<FieldValue>(() => parseFilter(query.customValue));
  const field = fields.find((item) => item.id === fieldId);
  const clear = () => {
    setFieldId(NONE);
    setValue(null);
    update({ customFieldId: "", customValue: "", customOperator: "" });
  };
  return (
    <form className={styles.filterForm} onSubmit={(event) => {
      event.preventDefault();
      if (!field || value === null) return;
      // The API compares a multiple choice field with a single option inside a list.
      const sent = field.type === "multiSelect" ? [String(value)] : value;
      update({ customFieldId: field.id, customOperator: operator, customValue: JSON.stringify(sent) });
    }}>
      <Choice label={t("conditionField")} value={fieldId}
        options={[{ value: NONE, label: t("none") }, ...fields.map((item) => ({ value: item.id, label: fieldName(item, t) }))]}
        onChange={(id) => {
          const next = fields.find((item) => item.id === id);
          if (!next) return clear();
          setFieldId(id);
          setOperator(operatorsFor(next.type)[0]);
          setValue(next.type === "checkbox" ? true : null);
        }} />
      {field && <>
        {operatorsFor(field.type).length > 1 && (
          <Choice label={t("operator")} value={operator}
            options={operatorsFor(field.type).map((item) => ({ value: item, label: t(item) }))}
            onChange={(next) => setOperator(next as Operator)} />
        )}
        <div className="stack gap-1!">
          <span className={styles.label}>{t("value")}</span>
          <RuleValue field={field} people={people} value={value} onChange={setValue} />
        </div>
        <div className="flex justify-end gap-2">
          {query.customFieldId && <button type="button" className="secondary" onClick={clear}>{t("clearFilter")}</button>}
          <button className="primary" disabled={value === null}>{t("applyFilter")}</button>
        </div>
      </>}
    </form>
  );
}
