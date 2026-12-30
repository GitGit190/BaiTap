"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import type { TaskConfiguration } from "@colen/shared";
import { Check, Choice } from "@/components/ui/Controls";

export function CustomListControls({
  config,
  query,
  update,
}: {
  config: TaskConfiguration;
  query: Record<string, string>;
  update: (patch: Record<string, string>) => void;
}) {
  const t = useTranslations("configuration");
  const [value, setValue] = useState("");
  const [fieldId, setFieldId] = useState(query.customFieldId || "__none");
  const [operator, setOperator] = useState(query.customOperator || "eq");
  const field = config.fields.find((f) => f.id === fieldId);
  const selected = (query.columns ?? "").split(",").filter(Boolean);
  const options = config.fields.map((f) => ({ value: f.id, label: f.name }));
  return (
    <details className="panel stack">
      <summary>
        {t("columns")} · {t("filter")} · {t("sort")}
      </summary>
      <fieldset className="toolbar">
        <legend>{t("columns")}</legend>
        {config.fields.map((f) => (
          <Check
            key={f.id}
            label={f.name}
            checked={selected.includes(f.id)}
            onChange={(checked) =>
              update({
                columns: (checked
                  ? [...selected, f.id]
                  : selected.filter((id) => id !== f.id)
                ).join(","),
              })
            }
          />
        ))}
      </fieldset>
      <Choice
        label={t("filter")}
        value={fieldId}
        options={[{ value: "__none", label: t("none") }, ...options]}
        onChange={(id) => {
          setFieldId(id);
          setValue("");
          setOperator("eq");
          if (id === "__none")
            update({ customFieldId: "", customValue: "", customOperator: "" });
        }}
      />
      {field && (
        <form
          className="toolbar"
          onSubmit={(event) => {
            event.preventDefault();
            const parsed =
              field.type === "number"
                ? Number(value)
                : field.type === "checkbox"
                  ? value === "true"
                  : field.type === "multiSelect"
                    ? [value]
                    : value;
            update({
              customFieldId: field.id,
              customValue: JSON.stringify(parsed),
              customOperator: operator,
            });
          }}
        >
          <Choice
            label={t("operator")}
            value={operator}
            options={[
              "eq",
              ...(["text", "textarea", "multiSelect"].includes(field.type)
                ? ["contains"]
                : []),
              ...(["number", "date"].includes(field.type) ? ["gt", "lt"] : []),
            ].map((v) => ({
              value: v,
              label: t(v),
            }))}
            onChange={setOperator}
          />
          {["checkbox", "radio", "select", "multiSelect"].includes(
            field.type,
          ) ? (
            <Choice
              label={t("value")}
              value={value || "__none"}
              options={[
                { value: "__none", label: t("none") },
                ...(field.type === "checkbox"
                  ? ["true", "false"]
                  : field.options
                ).map((v) => ({ value: v, label: v })),
              ]}
              onChange={(v) => setValue(v === "__none" ? "" : v)}
            />
          ) : (
            <label>
              {t("value")}
              <input
                required
                type={
                  field.type === "number"
                    ? "number"
                    : field.type === "date"
                      ? "date"
                      : "text"
                }
                value={value}
                onChange={(e) => setValue(e.target.value)}
              />
            </label>
          )}
          <button className="secondary" disabled={!value}>
            {t("filter")}
          </button>
        </form>
      )}
      <Choice
        label={t("sort")}
        value={query.sortFieldId ?? "__none"}
        options={[{ value: "__none", label: t("none") }, ...options]}
        onChange={(id) => update({ sortFieldId: id === "__none" ? "" : id })}
      />
      {query.sortFieldId && (
        <Choice
          label={t("sort")}
          value={query.sortDirection || "asc"}
          options={[
            { value: "asc", label: t("moveUp") },
            { value: "desc", label: t("moveDown") },
          ]}
          onChange={(v) => update({ sortDirection: v })}
        />
      )}
    </details>
  );
}
