"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { RadioGroup } from "radix-ui";
import { Check, Choice } from "@/components/ui/Controls";
import {
  type ConfigTaskType,
  type FieldValue,
  type Person,
  type TaskConfiguration,
} from "@colen/shared";

export function ConfiguredFields({
  config,
  type,
  values,
  people,
  onChange,
  disabled = false,
  requiredIds = [],
}: {
  config: TaskConfiguration;
  type: ConfigTaskType;
  values: Record<string, FieldValue>;
  people: Person[];
  onChange: (id: string, value: FieldValue) => void;
  disabled?: boolean;
  requiredIds?: string[];
}) {
  const t = useTranslations("configuration");
  return (
    <div className="stack">
      {type.form.map((group) => (
        <fieldset className="panel stack" key={group.id}>
          {group.name && <legend>{group.name}</legend>}
          {group.rows.map((row, index) => (
            <div
              key={index}
              className="grid gap-4"
              style={{
                gridTemplateColumns: `repeat(auto-fit, minmax(min(100%, 180px), 1fr))`,
              }}
            >
              {row.map((id) => {
                const field = config.fields.find((item) => item.id === id);
                if (!field) return null;
                const value = values[id] ?? null;
                const required = requiredIds.includes(id);
                const locked = disabled;
                const label = field.name + (required ? " *" : "");
                if (["radio", "select", "multiSelect"].includes(field.type) && !field.options.length)
                  return field.type === "multiSelect" ? (
                    <FreeMultipleValues key={id} label={label} value={Array.isArray(value) ? value : []}
                      disabled={locked} onChange={(next) => onChange(id, next.length ? next : null)} />
                  ) : (
                    <label key={id} className="choice-field">
                      <span>{label}</span>
                      <input disabled={locked} value={typeof value === "string" ? value : ""}
                        onChange={(event) => onChange(id, event.target.value || null)} />
                    </label>
                  );
                if (field.type === "checkbox")
                  return (
                    <Check
                      key={id}
                      label={label}
                      checked={value === true}
                      disabled={locked}
                      onChange={(v) => onChange(id, v)}
                    />
                  );
                if (field.type === "radio")
                  return (
                    <fieldset key={id} className="stack">
                      <legend>{label}</legend>
                      <RadioGroup.Root
                        value={typeof value === "string" ? value : ""}
                        disabled={locked}
                        onValueChange={(v) => onChange(id, v)}
                      >
                        {field.options.map((option) => (
                          <label key={option} className="check">
                            <RadioGroup.Item value={option}>
                              <RadioGroup.Indicator />
                            </RadioGroup.Item>
                            {option}
                          </label>
                        ))}
                      </RadioGroup.Root>
                    </fieldset>
                  );
                if (field.type === "select" || field.type === "userPicker") {
                  const options =
                    field.type === "userPicker"
                      ? people.map((p) => ({
                          value: p.id,
                          label: p.displayName,
                        }))
                      : field.options.map((option) => ({
                          value: option,
                          label: option,
                        }));
                  return (
                    <Choice
                      key={id}
                      label={label}
                      value={typeof value === "string" ? value : ""}
                      disabled={locked}
                      options={[
                        { value: "__none", label: t("none") },
                        ...options,
                      ]}
                      onChange={(v) => onChange(id, v === "__none" ? null : v)}
                    />
                  );
                }
                if (field.type === "multiSelect")
                  return (
                    <fieldset key={id} className="stack">
                      <legend>{label}</legend>
                      {field.options.map((option) => {
                        const selected = Array.isArray(value) ? value : [];
                        return (
                          <Check
                            key={option}
                            label={option}
                            disabled={locked}
                            checked={selected.includes(option)}
                            onChange={(checked) =>
                              onChange(
                                id,
                                checked
                                  ? [...selected, option]
                                  : selected.filter((v) => v !== option),
                              )
                            }
                          />
                        );
                      })}
                    </fieldset>
                  );
                return (
                  <label key={id} className="choice-field">
                    <span>{label}</span>
                    {field.type === "textarea" ? (
                      <textarea
                        disabled={locked}
                        value={typeof value === "string" ? value : ""}
                        onChange={(e) => onChange(id, e.target.value || null)}
                      />
                    ) : (
                      <input
                        disabled={locked}
                        type={
                          field.type === "number"
                            ? "number"
                            : field.type === "date"
                              ? "date"
                              : "text"
                        }
                        value={
                          typeof value === "string" || typeof value === "number"
                            ? value
                            : ""
                        }
                        onChange={(e) =>
                          onChange(
                            id,
                            e.target.value === ""
                              ? null
                              : field.type === "number"
                                ? Number(e.target.value)
                                : e.target.value,
                          )
                        }
                      />
                    )}
                  </label>
                );
              })}
            </div>
          ))}
        </fieldset>
      ))}
    </div>
  );
}

function FreeMultipleValues({ label, value, disabled, onChange }: {
  label: string; value: string[]; disabled: boolean; onChange: (value: string[]) => void;
}) {
  const t = useTranslations("configuration");
  const [text, setText] = useState(value.join("\n"));
  return <label className="choice-field">
    <span>{label}</span>
    <textarea disabled={disabled} value={text} placeholder={t("oneValuePerLine")}
      onChange={(event) => {
        const next = event.target.value;
        setText(next);
        onChange([...new Set(next.split("\n").map((item) => item.trim()).filter(Boolean))]);
      }} />
  </label>;
}
