"use client";
import { Fragment, useId, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { RadioGroup } from "radix-ui";
import { Check, Choice } from "@/components/ui/Controls";
import { RichTextEditor } from "@/components/ui/rich-text/RichTextEditor";
import {
  isEmptyValue,
  activeRequiredIds,
  fieldOnForm,
  hiddenFieldIds,
  PRIORITY_FIELD_ID,
  readOnlyValues,
  SUMMARY_FIELD_ID,
  TITLE_FIELD_ID,
  type CustomField,
  type FieldValue,
  type FormBlock,
  type Person,
  type TaskConfiguration,
  type TaskForm,
} from "@colen/shared";
import { fieldName, useFieldOptions } from "./builtin-fields";
import { AttachmentField } from "./AttachmentField";
import styles from "./configured-fields.module.css";

type SystemValues = { title: string; summary: string };

/** Renders a form in its saved layout. The title and summary appear only with `system`. */
export function ConfiguredFields({
  config,
  form,
  values,
  people,
  onChange,
  system,
  onSystemChange,
  disabled = false,
  requiredIds = [],
  lockedIds = Object.keys(readOnlyValues(form)),
  shownIds = [],
  showAll = false,
  omitIds = [],
  errors = {},
  uploadPath,
  taskId,
}: {
  config: TaskConfiguration;
  form: TaskForm;
  values: Record<string, FieldValue>;
  people: Person[];
  onChange: (id: string, value: FieldValue) => void;
  system?: SystemValues;
  onSystemChange?: (patch: Partial<SystemValues>) => void;
  disabled?: boolean;
  /** Required besides the fields of the form itself. */
  requiredIds?: string[];
  /** Fields that show their value without accepting changes. */
  lockedIds?: string[];
  /** Fields to show even when their condition hides them. */
  shownIds?: string[];
  /** Shows the whole form regardless of its conditions. */
  showAll?: boolean;
  /** Fields the caller shows elsewhere. */
  omitIds?: readonly string[];
  errors?: Record<string, string>;
  uploadPath?: string;
  taskId?: string;
}) {
  const t = useTranslations("configuration");
  const hidden = new Set(showAll ? [] : hiddenFieldIds(form, values, shownIds));
  const optionsOf = useFieldOptions();
  const active = activeRequiredIds(form, values, shownIds);

  function renderField(id: string) {
    if (hidden.has(id) || omitIds.includes(id)) return null;
    const settings = form.fields.find((item) => item.fieldId === id);
    const isSystem = id === TITLE_FIELD_ID || id === SUMMARY_FIELD_ID;
    const shared = config.fields.find((item) => item.id === id);
    const field = shared && fieldOnForm(form, shared);
    if (!settings || (isSystem ? !system : !field)) return null;
    // Without the system fields the form edits an existing task, where only the caller decides.
    const required =
      requiredIds.includes(id) ||
      (!!system && active.includes(id));
    const title = settings.title || fieldTitle(id, field, t);
    // The message goes away as soon as the field is filled in.
    const answered = errors[id] === "REQUIRED_FIELD" && !isEmptyValue(values[id]);
    const error = answered ? undefined : errors[id];
    const locked = lockedIds.includes(id);
    return (
      <FieldShell
        key={id}
        title={title}
        subtitle={settings.subtitle}
        required={required}
        note={locked ? t("readOnly") : undefined}
        error={
          error && t(error === "REQUIRED_FIELD" ? "fieldRequired" : "fieldInvalid")
        }
      >
        {(control) => {
          if (id === TITLE_FIELD_ID)
            return (
              <input
                {...control}
                maxLength={255}
                disabled={disabled}
                value={system?.title ?? ""}
                onChange={(event) =>
                  onSystemChange?.({ title: event.target.value })
                }
              />
            );
          if (id === SUMMARY_FIELD_ID)
            return (
              <RichTextEditor
                label={control["aria-label"]}
                describedBy={control["aria-describedby"]}
                disabled={disabled}
                value={system?.summary ?? ""}
                onChange={(summary) => onSystemChange?.({ summary })}
              />
            );
          return (
            <FieldControl
              field={field!}
              value={values[id] ?? null}
              people={people}
              disabled={disabled || locked}
              control={control}
              uploadPath={uploadPath}
              taskId={taskId}
              onChange={(value) => onChange(id, value)}
            />
          );
        }}
      </FieldShell>
    );
  }

  const renderConditions = (row: string[]): ReactNode[] => form.conditions.flatMap((condition) => {
    const select = row.includes(condition.fieldId) &&
      config.fields.find((field) => field.id === condition.fieldId);
    const blocks = select ? condition.layout.map(renderBlock).filter(Boolean) : [];
    if (!select || !blocks.length) return [];
    const chosen = optionsOf(fieldOnForm(form, select))
      .filter((option) => condition.options.includes(option.value));
    return [
      <div key={condition.id} className={styles.condition}>
        {showAll && <span className={styles.subtitle}>
          {t("showWhenAnswer", { name: fieldTitle(select.id, select, t) })}{" "}
          {chosen.map((option) => option.label).join(", ") || "—"}
        </span>}
        {blocks}
      </div>,
    ];
  });
  const renderRow = (row: string[], key: number) => {
    const fields = row.map(renderField).filter(Boolean);
    const conditions = renderConditions(row);
    return (fields.length > 0 || conditions.length > 0) && (
      <Fragment key={key}>
        {fields.length > 0 && <div className={styles.row}>{fields}</div>}
        {conditions}
      </Fragment>
    );
  };
  function renderBlock(block: FormBlock, index: number): ReactNode {
    if (block.kind === "row") return renderRow(block.fieldIds, index);
    const rows = block.rows.map(renderRow);
    return rows.some(Boolean) && (
      <fieldset key={block.id} className={styles.group}>
        {block.name && <legend>{block.name}</legend>}
        {rows}
      </fieldset>
    );
  }
  return <div className={styles.form}>{form.layout.map(renderBlock)}</div>;
}

export function fieldTitle(
  id: string,
  field: CustomField | undefined,
  t: (key: string) => string,
) {
  if (id === TITLE_FIELD_ID) return t("systemTitle");
  if (id === SUMMARY_FIELD_ID) return t("systemSummary");
  return field ? fieldName(field, t) : id;
}

export type ControlProps = { "aria-label": string; "aria-describedby"?: string };

function FieldShell({
  title,
  subtitle,
  required,
  note,
  error,
  children,
}: {
  title: string;
  subtitle: string;
  required: boolean;
  note?: string;
  error?: string;
  children: (control: ControlProps) => ReactNode;
}) {
  const id = useId();
  const label = title + (required ? " *" : "");
  const describedBy = [subtitle && id + "-subtitle", error && id + "-error"]
    .filter(Boolean)
    .join(" ");
  return (
    <div className={styles.field} data-invalid={!!error}>
      <span className={styles.title}>
        {title}
        {required && <span className={styles.required} aria-hidden> *</span>}
        {note && <span className={styles.note}> · {note}</span>}
      </span>
      {subtitle && (
        <span id={id + "-subtitle"} className={styles.subtitle}>{subtitle}</span>
      )}
      {children({
        "aria-label": label,
        "aria-describedby": describedBy || undefined,
      })}
      {error && <span id={id + "-error"} role="alert" className={styles.error}>{error}</span>}
    </div>
  );
}

export function FieldControl({
  field,
  value,
  people,
  disabled,
  control,
  uploadPath,
  taskId,
  onChange,
}: {
  field: CustomField;
  value: FieldValue;
  people: Person[];
  disabled: boolean;
  control: ControlProps;
  uploadPath?: string;
  taskId?: string;
  onChange: (value: FieldValue) => void;
}) {
  const t = useTranslations("configuration");
  const optionsOf = useFieldOptions();
  const text = typeof value === "string" ? value : "";
  const list = Array.isArray(value) ? value : [];
  const label = control["aria-label"];
  const freeText = !field.options.length;
  const input = (type: "text" | "number" | "date") => (
    <input
      {...control}
      type={type}
      step={type === "number" ? "any" : undefined}
      disabled={disabled}
      value={typeof value === "number" ? value : text}
      onChange={({ target }) => {
        if (target.value === "") onChange(null);
        else onChange(type === "number" ? Number(target.value) : target.value);
      }}
    />
  );
  switch (field.type) {
    case "textarea":
      return (
        <RichTextEditor
          label={label}
          describedBy={control["aria-describedby"]}
          disabled={disabled}
          value={text}
          onChange={(next) => onChange(next || null)}
        />
      );
    case "checkbox":
      return (
        <Check
          label={<span className="sr-only">{label}</span>}
          checked={value === true}
          disabled={disabled}
          onChange={onChange}
        />
      );
    case "attachment":
      return (
        <AttachmentField
          label={label}
          value={list}
          disabled={disabled}
          uploadPath={uploadPath}
          taskId={taskId}
          onChange={(next) => onChange(next.length ? next : null)}
        />
      );
    case "radio":
      if (freeText) return input("text");
      return (
        <RadioGroup.Root
          {...control}
          className={styles.options}
          value={text}
          disabled={disabled}
          onValueChange={onChange}
        >
          {field.options.map((option) => (
            <label key={option} className={styles.radio}>
              <RadioGroup.Item value={option}>
                <RadioGroup.Indicator />
              </RadioGroup.Item>
              {option}
            </label>
          ))}
        </RadioGroup.Root>
      );
    case "multiSelect":
      if (freeText)
        return (
          <FreeMultipleValues
            control={control}
            value={list}
            disabled={disabled}
            onChange={(next) => onChange(next.length ? next : null)}
          />
        );
      return (
        <div role="group" {...control} className={styles.options}>
          {field.options.map((option) => (
            <Check
              key={option}
              label={option}
              disabled={disabled}
              checked={list.includes(option)}
              onChange={(checked) => {
                const next = checked
                  ? [...list, option]
                  : list.filter((item) => item !== option);
                onChange(next.length ? next : null);
              }}
            />
          ))}
        </div>
      );
    case "select":
      if (freeText) return input("text");
      return (
        <PickOne
          label={label}
          value={text}
          disabled={disabled}
          none={field.id === PRIORITY_FIELD_ID ? undefined : t("none")}
          options={optionsOf(field)}
          onChange={onChange}
        />
      );
    case "userPicker":
      return (
        <PickOne
          label={label}
          value={text}
          disabled={disabled}
          none={t("none")}
          options={people.map((person) => ({
            value: person.id,
            label: person.displayName,
          }))}
          onChange={onChange}
        />
      );
    case "number":
    case "date":
      return input(field.type);
    default:
      return input("text");
  }
}

function PickOne({ label, value, disabled, none, options, onChange }: {
  label: string;
  value: string;
  disabled: boolean;
  /** Offers to leave the field empty. */
  none?: string;
  options: { value: string; label: string; icon?: ReactNode }[];
  onChange: (value: string | null) => void;
}) {
  return (
    <Choice
      label={label}
      externalLabel
      value={value}
      disabled={disabled}
      options={none === undefined ? options : [{ value: "__none", label: none }, ...options]}
      onChange={(next) => onChange(next === "__none" ? null : next)}
    />
  );
}

function FreeMultipleValues({ control, value, disabled, onChange }: {
  control: ControlProps;
  value: string[];
  disabled: boolean;
  onChange: (value: string[]) => void;
}) {
  const t = useTranslations("configuration");
  const [text, setText] = useState(value.join("\n"));
  return (
    <textarea
      {...control}
      disabled={disabled}
      value={text}
      placeholder={t("oneValuePerLine")}
      onChange={(event) => {
        setText(event.target.value);
        onChange(uniqueLines(event.target.value));
      }}
    />
  );
}

export const uniqueLines = (text: string) => [
  ...new Set(text.split("\n").map((item) => item.trim()).filter(Boolean)),
];
