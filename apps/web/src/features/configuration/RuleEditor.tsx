"use client";
import { useTranslations } from "next-intl";
import { Cross2Icon, PlusIcon } from "@radix-ui/react-icons";
import type { CustomField, FieldValue, Person, Rule } from "@colen/shared";
import { fieldName, useFieldOptions } from "./builtin-fields";
import { Choice } from "@/components/ui/Controls";
import styles from "./rule-editor.module.css";

type Leaf = Extract<Rule, { fieldId: string }>;
type Operator = Leaf["operator"];

const RULE_DEPTH_LIMIT = 2;

/** Comparisons that can match a value of this type. */
function operatorsFor(type: CustomField["type"]): Operator[] {
  if (type === "attachment") return ["empty"];
  if (type === "multiSelect") return ["contains", "empty"];
  if (type === "text" || type === "textarea") return ["eq", "neq", "contains", "empty"];
  return type === "checkbox" ? ["eq"] : ["eq", "neq", "empty"];
}

function newLeaf(field: CustomField): Leaf {
  const value: FieldValue =
    field.type === "checkbox" ? true
      : ["radio", "select", "multiSelect"].includes(field.type) ? (field.options[0] ?? null)
        : null;
  return { fieldId: field.id, operator: operatorsFor(field.type)[0], value };
}

/** Edits an AND/OR rule. Without a rule it only offers to add one. */
export function RuleEditor({ label, rule, fields, people = [], onChange }: {
  label: string;
  rule: Rule | null;
  fields: CustomField[];
  people?: Person[];
  onChange: (rule: Rule | null) => void;
}) {
  const t = useTranslations("configuration");
  if (!rule)
    return (
      <button type="button" className={styles.add} disabled={!fields.length}
        onClick={() => onChange({ mode: "and", rules: [newLeaf(fields[0])] })}>
        <PlusIcon aria-hidden /> {label}
      </button>
    );
  // Older rules may be a single comparison.
  const group = "mode" in rule ? rule : { mode: "and" as const, rules: [rule] };
  return (
    <section className={styles.root} aria-label={label}>
      <header className={styles.header}>
        <strong>{label}</strong>
        <button type="button" className="icon-button" aria-label={t("remove") + " · " + label}
          onClick={() => onChange(null)}><Cross2Icon /></button>
      </header>
      <RuleGroup group={group} fields={fields} people={people} depth={0} onChange={onChange} />
    </section>
  );
}

function RuleGroup({ group, fields, people, depth, onChange }: {
  group: Extract<Rule, { mode: string }>;
  fields: CustomField[];
  people: Person[];
  depth: number;
  onChange: (rule: Rule | null) => void;
}) {
  const t = useTranslations("configuration");
  const replace = (index: number, next: Rule | null) => {
    const rules = group.rules.flatMap((item, i) => (i !== index ? [item] : next ? [next] : []));
    onChange(rules.length ? { ...group, rules } : null);
  };
  return (
    <div className={styles.group}>
      {(group.rules.length > 1 || depth > 0) && (
        <div className={styles.modes} role="group" aria-label={t("matchMode")}>
          {(["and", "or"] as const).map((mode) => (
            <button key={mode} type="button" aria-pressed={group.mode === mode}
              onClick={() => onChange({ ...group, mode })}>
              {t(mode === "and" ? "matchAll" : "matchAny")}
            </button>
          ))}
        </div>
      )}
      {group.rules.map((child, index) =>
        "mode" in child ? (
          <RuleGroup key={index} group={child} fields={fields} people={people} depth={depth + 1}
            onChange={(next) => replace(index, next)} />
        ) : (
          <RuleRow key={index} leaf={child} fields={fields} people={people}
            onChange={(next) => replace(index, next)} />
        ),
      )}
      <div className={styles.actions}>
        <button type="button" className={styles.add} disabled={!fields.length}
          onClick={() => onChange({ ...group, rules: [...group.rules, newLeaf(fields[0])] })}>
          <PlusIcon aria-hidden /> {t("addCondition")}
        </button>
        {depth < RULE_DEPTH_LIMIT && (
          <button type="button" className={styles.add} disabled={!fields.length}
            onClick={() => onChange({
              ...group,
              rules: [...group.rules, {
                mode: group.mode === "and" ? "or" : "and", rules: [newLeaf(fields[0])],
              }],
            })}>
            <PlusIcon aria-hidden /> {t("addConditionGroup")}
          </button>
        )}
      </div>
    </div>
  );
}

function RuleRow({ leaf, fields, people, onChange }: {
  leaf: Leaf;
  fields: CustomField[];
  people: Person[];
  onChange: (rule: Rule | null) => void;
}) {
  const t = useTranslations("configuration");
  const field = fields.find((item) => item.id === leaf.fieldId);
  const operators = field ? operatorsFor(field.type) : [leaf.operator];
  return (
    <div className={styles.row}>
      <Choice label={t("conditionField")} externalLabel value={leaf.fieldId}
        options={fields.map((item) => ({ value: item.id, label: fieldName(item, t) }))}
        onChange={(id) => {
          const next = fields.find((item) => item.id === id);
          if (next) onChange(newLeaf(next));
        }} />
      <Choice label={t("operator")} externalLabel value={leaf.operator}
        options={operators.map((value) => ({ value, label: t(value) }))}
        onChange={(operator) => onChange({ ...leaf, operator: operator as Operator })} />
      {field && leaf.operator !== "empty" && (
        <RuleValue field={field} people={people} value={leaf.value}
          onChange={(value) => onChange({ ...leaf, value })} />
      )}
      <button type="button" className="icon-button" aria-label={t("removeCondition")}
        onClick={() => onChange(null)}><Cross2Icon /></button>
    </div>
  );
}

/** Enters one value to compare a field with. */
export function RuleValue({ field, people, value, onChange }: {
  field: CustomField;
  people: Person[];
  value: FieldValue;
  onChange: (value: FieldValue) => void;
}) {
  const t = useTranslations("configuration");
  const optionsOf = useFieldOptions();
  const label = t("value");
  if (field.type === "checkbox")
    return <Choice label={label} externalLabel value={String(value === true)}
      options={[{ value: "true", label: t("checked") }, { value: "false", label: t("unchecked") }]}
      onChange={(next) => onChange(next === "true")} />;
  if (field.type === "userPicker" || field.options.length)
    return <Choice label={label} externalLabel value={String(value ?? "")}
      options={field.type === "userPicker"
        ? people.map((person) => ({ value: person.id, label: person.displayName }))
        : optionsOf(field)}
      onChange={onChange} />;
  const number = field.type === "number";
  return <input aria-label={label} placeholder={label} step={number ? "any" : undefined}
    type={number ? "number" : field.type === "date" ? "date" : "text"}
    value={typeof value === "number" || typeof value === "string" ? value : ""}
    onChange={({ target }) =>
      onChange(target.value === "" ? null : number ? Number(target.value) : target.value)} />;
}

/** Describes a rule in one line. */
export function useRuleText(fields: CustomField[], people: Person[] = []) {
  const t = useTranslations("configuration");
  const optionsOf = useFieldOptions();
  const describe = (rule: Rule): string => {
    if ("mode" in rule)
      return rule.rules
        .map((child) => ("mode" in child && child.rules.length > 1 ? "(" + describe(child) + ")" : describe(child)))
        .join(" " + t(rule.mode === "and" ? "andWord" : "orWord") + " ");
    const field = fields.find((item) => item.id === rule.fieldId);
    const value =
      field?.type === "checkbox" ? t(rule.value === true ? "checked" : "unchecked")
        : field?.type === "userPicker"
          ? (people.find((person) => person.id === rule.value)?.displayName ?? String(rule.value ?? "—"))
          : ((field && optionsOf(field).find((option) => option.value === rule.value)?.label) ??
            String(rule.value ?? "—"));
    return [field ? fieldName(field, t) : rule.fieldId, t(rule.operator).toLowerCase(), rule.operator === "empty" ? "" : value]
      .filter(Boolean).join(" ");
  };
  return describe;
}
