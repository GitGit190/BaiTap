"use client";
import { useConfigurationEditor } from "./ConfigurationProvider";
import { useState } from "react";
import { type CustomField } from "@colen/shared";
import { Check, Choice } from "@/components/ui/Controls";
import { RuleEditor } from "./RuleEditor";
import { useFieldTypeOptions } from "./FieldTypeIcon";

export function FieldDetails() {
  const { t, config, update, field, updateField } = useConfigurationEditor();
  const fieldOptions = useFieldTypeOptions();
  return (
    <div className="panel stack">
      {field && (
        <>
          <label>
            {t("name")}
            <input
              value={field.name}
              onChange={(e) => updateField({ name: e.target.value })}
            />
          </label>
          <Choice
            label={t("type")}
            value={field.type}
            options={fieldOptions}
            onChange={(v) =>
              updateField({
                type: v as CustomField["type"],
                defaultValue: null,
              })
            }
          />
          {["radio", "select", "multiSelect"].includes(field.type) && (
            <label>
              {t("options")}
              <OptionsInput
                key={field.id}
                options={field.options}
                onChange={(options) => updateField({ options })}
              />
            </label>
          )}
          {["checkbox", "radio", "select", "multiSelect"].includes(
            field.type,
          ) ? (
            <div className="stack">
              {field.type !== "multiSelect" && (
                <Choice
                  label={t("defaultValue")}
                  value={String(field.defaultValue ?? "__none")}
                  options={[
                    { value: "__none", label: t("none") },
                    ...(field.type === "checkbox"
                      ? ["true", "false"]
                      : field.options
                    ).map((v) => ({ value: v, label: v })),
                  ]}
                  onChange={(v) =>
                    updateField({
                      defaultValue:
                        v === "__none"
                          ? null
                          : field.type === "checkbox"
                            ? v === "true"
                            : v,
                    })
                  }
                />
              )}
              {field.type === "multiSelect" && <span>{t("defaultValue")}</span>}
              {field.type === "multiSelect" &&
                field.options.map((option) => {
                  const selected = Array.isArray(field.defaultValue)
                    ? field.defaultValue
                    : [];
                  return (
                    <Check
                      key={option}
                      label={option}
                      checked={selected.includes(option)}
                      onChange={(checked) =>
                        updateField({
                          defaultValue: checked
                            ? [...selected, option]
                            : selected.filter((v) => v !== option),
                        })
                      }
                    />
                  );
                })}
            </div>
          ) : (
            <label>
              {t("defaultValue")}
              <input
                type={
                  field.type === "number"
                    ? "number"
                    : field.type === "date"
                      ? "date"
                      : "text"
                }
                value={String(field.defaultValue ?? "")}
                onChange={(e) =>
                  updateField({
                    defaultValue: !e.target.value
                      ? null
                      : field.type === "number"
                        ? Number(e.target.value)
                        : e.target.value,
                  })
                }
              />
            </label>
          )}
          <Check
            label={t("required")}
            checked={field.required}
            onChange={(required) => updateField({ required })}
          />
          <Check
            label={t("readOnly")}
            checked={field.readOnly}
            onChange={(readOnly) => updateField({ readOnly })}
          />
          <h3>{t("visibleWhen")}</h3>
          <RuleEditor
            rule={field.visibleWhen}
            fields={config.fields.filter((f) => f.id !== field.id)}
            onChange={(visibleWhen) => updateField({ visibleWhen })}
          />
          <h3>{t("requiredWhen")}</h3>
          <RuleEditor
            rule={field.requiredWhen}
            fields={config.fields.filter((f) => f.id !== field.id)}
            onChange={(requiredWhen) => updateField({ requiredWhen })}
          />
          <button
            className="secondary"
            onClick={() =>
              update((d) => {
                d.fields = d.fields.filter((f) => f.id !== field.id);
                for (const item of d.types) {
                  for (const group of item.form)
                    group.rows = group.rows
                      .map((row) => row.filter((id) => id !== field.id))
                      .filter((row) => row.length);
                  for (const edge of item.workflow.transitions)
                    edge.requiredFieldIds = edge.requiredFieldIds.filter(
                      (id) => id !== field.id,
                    );
                }
              })
            }
          >
            {t("remove")}
          </button>
        </>
      )}
    </div>
  );
}

function OptionsInput({
  options,
  onChange,
}: {
  options: string[];
  onChange: (options: string[]) => void;
}) {
  const [text, setText] = useState(options.join("\n"));
  return (
    <textarea
      value={text}
      onChange={(event) => {
        const next = event.target.value;
        setText(next);
        onChange(
          next
            .split("\n")
            .map((item) => item.trim())
            .filter(Boolean),
        );
      }}
    />
  );
}
