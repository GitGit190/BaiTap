"use client";
import { useTranslations } from "next-intl";
import type { CustomField, Rule } from "@colen/shared";
import { Choice } from "@/components/ui/Controls";

export function RuleEditor({
  rule,
  fields,
  onChange,
}: {
  rule: Rule | null;
  fields: CustomField[];
  onChange: (rule: Rule | null) => void;
}) {
  const t = useTranslations("configuration");
  const selectedField =
    rule && !("mode" in rule)
      ? fields.find((item) => item.id === rule.fieldId)
      : undefined;
  const leaf = (): Rule => ({
    fieldId: fields[0]?.id ?? "",
    operator: "eq",
    value: "",
  });
  if (!rule)
    return (
      <button
        type="button"
        className="secondary"
        disabled={!fields.length}
        onClick={() => onChange({ mode: "and", rules: [leaf()] })}
      >
        {t("condition")}
      </button>
    );
  return (
    <div className="panel stack">
      {"mode" in rule ? (
        <>
          <Choice
            label={t("condition")}
            value={rule.mode}
            options={["and", "or"].map((v) => ({ value: v, label: t(v) }))}
            onChange={(v) => onChange({ ...rule, mode: v as "and" | "or" })}
          />
          {rule.rules.map((child, index) => (
            <div key={index}>
              <RuleEditor
                rule={child}
                fields={fields}
                onChange={(next) => {
                  const rules = rule.rules.flatMap((item, i) =>
                    i !== index ? [item] : next ? [next] : [],
                  );
                  onChange(rules.length ? { ...rule, rules } : null);
                }}
              />
            </div>
          ))}
          <div className="toolbar">
            <button
              type="button"
              className="secondary"
              disabled={!fields.length}
              onClick={() =>
                onChange({ ...rule, rules: [...rule.rules, leaf()] })
              }
            >
              {t("add")}
            </button>
            <button
              type="button"
              className="secondary"
              disabled={!fields.length}
              onClick={() =>
                onChange({
                  ...rule,
                  rules: [...rule.rules, { mode: "or", rules: [leaf()] }],
                })
              }
            >
              {t("or")}
            </button>
          </div>
        </>
      ) : (
        <>
          <Choice
            label={t("fields")}
            value={rule.fieldId}
            options={fields.map((f) => ({ value: f.id, label: f.name }))}
            onChange={(fieldId) => onChange({ ...rule, fieldId, value: null })}
          />
          <Choice
            label={t("operator")}
            value={rule.operator}
            options={["eq", "neq", "contains", "empty"].map((v) => ({
              value: v,
              label: t(v),
            }))}
            onChange={(operator) =>
              onChange({ ...rule, operator: operator as typeof rule.operator })
            }
          />
          {rule.operator !== "empty" &&
            (["checkbox", "radio", "select", "multiSelect"].includes(
              selectedField?.type ?? "",
            ) ? (
              <Choice
                label={t("value")}
                value={
                  typeof rule.value === "boolean"
                    ? String(rule.value)
                    : String(rule.value ?? "") || "__none"
                }
                options={[
                  { value: "__none", label: t("none") },
                  ...(selectedField?.type === "checkbox"
                    ? ["true", "false"]
                    : (selectedField?.options ?? [])
                  ).map((v) => ({ value: v, label: v })),
                ]}
                onChange={(v) =>
                  onChange({
                    ...rule,
                    value:
                      v === "__none"
                        ? null
                        : selectedField?.type === "checkbox"
                          ? v === "true"
                          : v,
                  })
                }
              />
            ) : (
              <label>
                {t("value")}
                <input
                  type={
                    selectedField?.type === "number"
                      ? "number"
                      : selectedField?.type === "date"
                        ? "date"
                        : "text"
                  }
                  value={String(rule.value ?? "")}
                  onChange={(e) => {
                    const field = fields.find(
                      (item) => item.id === rule.fieldId,
                    );
                    const value =
                      field?.type === "number"
                        ? Number(e.target.value)
                        : field?.type === "checkbox"
                          ? e.target.value === "true"
                          : e.target.value;
                    onChange({ ...rule, value });
                  }}
                />
              </label>
            ))}
        </>
      )}
      <button
        type="button"
        className="secondary"
        onClick={() => onChange(null)}
      >
        {t("remove")}
      </button>
    </div>
  );
}
