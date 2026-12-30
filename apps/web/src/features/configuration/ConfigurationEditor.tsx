"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  configurationIssues,
  fieldTypes,
  formDefaults,
  type CustomField,
  type FieldValue,
  type TaskConfiguration,
  type ConfigTaskType,
} from "@colen/shared";
import { Check, Choice } from "@/components/ui/Controls";
import { QueryState } from "@/components/ui/QueryState";
import {
  configurationApi,
  type ConfigurationDraft,
} from "@/services/configurationApi";
import type { ProjectScope } from "@/layouts/Workspace";
import { RuleEditor } from "./RuleEditor";
import { WorkflowEditor } from "./WorkflowEditor";
import { ConfiguredFields } from "./ConfiguredFields";

const newId = () => crypto.randomUUID();
export function ConfigurationEditor({ projectApiPath }: ProjectScope) {
  const query = configurationApi.useConfigurationDraftQuery(projectApiPath);
  if (query.error || !query.currentData) return <QueryState query={query} />;
  return (
    <Editor
      key={projectApiPath}
      path={projectApiPath}
      initial={query.currentData}
    />
  );
}

function Editor({
  path,
  initial,
}: {
  path: string;
  initial: ConfigurationDraft;
}) {
  const t = useTranslations("configuration");
  const [config, setConfig] = useState(initial.config);
  const [version, setVersion] = useState(initial.version);
  const [saved, setSaved] = useState(JSON.stringify(initial.config));
  const [hasDraft, setHasDraft] = useState(initial.hasDraft);
  const [tab, setTab] = useState("types");
  const [typeId, setTypeId] = useState(initial.config.types[0].id);
  const [fieldId, setFieldId] = useState(initial.config.fields[0]?.id ?? "");
  const [preview, setPreview] = useState(false);
  const [previewValues, setPreviewValues] = useState<
    Record<string, FieldValue>
  >({});
  const [types, setTypes] = useState<Record<string, string>>({});
  const [statuses, setStatuses] = useState<Record<string, string>>({});
  const [saveDraft, saving] = configurationApi.useSaveConfigurationMutation();
  const [publish, publishing] =
    configurationApi.usePublishConfigurationMutation();
  const impact = configurationApi.useConfigurationImpactQuery(path, {
    skip: !hasDraft,
  });
  const dirty = saved !== JSON.stringify(config);
  const issues = configurationIssues(config);
  const type =
    config.types.find((item) => item.id === typeId) ?? config.types[0];
  const field =
    config.fields.find((item) => item.id === fieldId) ?? config.fields[0];
  function update(mutator: (draft: TaskConfiguration) => void) {
    const next = structuredClone(config);
    mutator(next);
    setConfig(next);
  }
  function updateType(next: ConfigTaskType) {
    update((draft) => {
      draft.types = draft.types.map((item) =>
        item.id === next.id ? next : item,
      );
    });
  }
  function updateField(patch: Partial<CustomField>) {
    if (field)
      update((draft) =>
        Object.assign(
          draft.fields.find((f) => f.id === field.id)!,
          patch,
        ),
      );
  }
  async function save() {
    try {
      const result = await saveDraft({ path, version, config }).unwrap();
      setVersion(result.version);
      setSaved(JSON.stringify(config));
      setHasDraft(true);
      toast.success(t("saved"));
    } catch {
      toast.error(t("invalid"));
    }
  }
  async function apply() {
    try {
      await publish({ path, version, types, statuses }).unwrap();
      setHasDraft(false);
      setVersion(version + 1);
      setTypes({});
      setStatuses({});
      toast.success(t("saved"));
    } catch {
      toast.error(t("invalid"));
    }
  }
  function place(id: string, groupId: string, rowIndex: number) {
    const next = structuredClone(type);
    for (const group of next.form)
      group.rows = group.rows
        .map((row) => row.filter((f) => f !== id))
        .filter((row) => row.length);
    const group = next.form.find((g) => g.id === groupId);
    if (!group) return;
    if (
      rowIndex < 0 ||
      !group.rows[rowIndex] ||
      group.rows[rowIndex].length >= 4
    )
      group.rows.push([id]);
    else group.rows[rowIndex].push(id);
    updateType(next);
  }
  return (
    <div className="stack">
      <div className="toolbar">
        {["types", "fields", "statuses", "form", "workflow"].map((name) => (
          <button
            key={name}
            className={tab === name ? "primary" : "secondary"}
            onClick={() => {
              setTab(name);
              setPreview(false);
            }}
          >
            {t(name)}
          </button>
        ))}
      </div>
      {tab === "types" && (
        <div className="panel stack">
          {config.types.map((item) => (
            <div key={item.id} className="toolbar">
              <input
                aria-label={t("name")}
                value={item.name}
                onChange={(e) =>
                  update((d) => {
                    d.types.find((x) => x.id === item.id)!.name =
                      e.target.value;
                  })
                }
              />
              <button
                className="secondary"
                disabled={config.types.length === 1}
                onClick={() =>
                  update((d) => {
                    d.types = d.types.filter((x) => x.id !== item.id);
                  })
                }
              >
                {t("remove")}
              </button>
            </div>
          ))}
          <button
            className="secondary"
            onClick={() =>
              update((d) => {
                d.types.push({
                  ...structuredClone(type),
                  id: newId(),
                  name: t("types"),
                });
              })
            }
          >
            {t("add")}
          </button>
        </div>
      )}
      {tab === "fields" && (
        <div className="panel stack">
          <Choice
            label={t("fields")}
            value={field?.id ?? ""}
            options={config.fields.map((f) => ({ value: f.id, label: f.name }))}
            onChange={setFieldId}
          />
          <button
            className="secondary"
            onClick={() => {
              const id = newId();
              update((d) =>
                d.fields.push({
                  id,
                  name: t("text"),
                  type: "text",
                  options: [],
                  defaultValue: null,
                  required: false,
                  readOnly: false,
                  visibleWhen: null,
                  requiredWhen: null,
                }),
              );
              setFieldId(id);
            }}
          >
            {t("add")}
          </button>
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
                options={fieldTypes.map((v) => ({ value: v, label: t(v) }))}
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
                        v === "__none" ? null : field.type === "checkbox" ? v === "true" : v,
                        })
                      }
                    />
                  )}
                  {field.type === "multiSelect" && (
                    <span>{t("defaultValue")}</span>
                  )}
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
      )}
      {tab === "statuses" && (
        <div className="panel stack">
          {config.statuses.map((s) => (
            <div key={s.id} className="panel stack">
              <label>
                {t("name")}
                <input
                  value={s.name}
                  onChange={(e) =>
                    update((d) => {
                      d.statuses.find((x) => x.id === s.id)!.name =
                        e.target.value;
                    })
                  }
                />
              </label>
              <label>
                {t("color")}
                <input
                  type="color"
                  value={s.color}
                  onChange={(e) =>
                    update((d) => {
                      d.statuses.find((x) => x.id === s.id)!.color =
                        e.target.value;
                    })
                  }
                />
              </label>
              <Choice
                label={t("category")}
                value={s.category}
                options={["todo", "progress", "done"].map((v) => ({
                  value: v,
                  label: t(v),
                }))}
                onChange={(v) =>
                  update((d) => {
                    d.statuses.find((x) => x.id === s.id)!.category =
                      v as typeof s.category;
                  })
                }
              />
              <button
                className="secondary"
                disabled={
                  config.statuses.length === 1 ||
                  config.types.some((x) => x.workflow.statusIds.includes(s.id))
                }
                onClick={() =>
                  update((d) => {
                    d.statuses = d.statuses.filter((x) => x.id !== s.id);
                  })
                }
              >
                {t("remove")}
              </button>
            </div>
          ))}
          <button
            className="secondary"
            onClick={() =>
              update((d) =>
                d.statuses.push({
                  id: newId(),
                  name: t("statuses"),
                  color: "#64748b",
                  category: "todo",
                }),
              )
            }
          >
            {t("add")}
          </button>
        </div>
      )}
      {(tab === "form" || tab === "workflow") && (
        <>
          <Choice
            label={t("types")}
            value={type.id}
            options={config.types.map((x) => ({ value: x.id, label: x.name }))}
            onChange={(id) => {
              setTypeId(id);
              setPreview(false);
            }}
          />
          {tab === "workflow" ? (
            <WorkflowEditor
              key={type.id}
              config={config}
              type={type}
              onChange={updateType}
            />
          ) : (
            <>
              <div className="toolbar">
                {config.fields.map((f) => (
                  <span
                    className="secondary"
                    key={f.id}
                    draggable
                    onDragStart={(e) =>
                      e.dataTransfer.setData("text/plain", f.id)
                    }
                  >
                    {f.name}
                  </span>
                ))}
              </div>
              {type.form.map((group, gi) => (
                <div className="panel stack" key={group.id}>
                  <div
                    className="panel stack"
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      const id = e.dataTransfer.getData("text/plain");
                      if (config.fields.some((f) => f.id === id))
                        place(id, group.id, -1);
                    }}
                  >
                    {t("addRow")}
                  </div>
                  <input
                    aria-label={t("name")}
                    value={group.name}
                    onChange={(e) => {
                      const next = structuredClone(type);
                      next.form[gi].name = e.target.value;
                      updateType(next);
                    }}
                  />
                  {group.rows.map((row, ri) => (
                    <div
                      className="toolbar panel"
                      key={ri}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        const id = e.dataTransfer.getData("text/plain");
                        if (config.fields.some((f) => f.id === id))
                          place(id, group.id, ri);
                      }}
                    >
                      {row.map((id) => (
                        <span
                          className="secondary"
                          key={id}
                          draggable
                          onDragStart={(e) =>
                            e.dataTransfer.setData("text/plain", id)
                          }
                        >
                          {config.fields.find((f) => f.id === id)?.name}
                          <button
                            aria-label={t("remove")}
                            onClick={() => {
                              const next = structuredClone(type);
                              next.form[gi].rows[ri] = row.filter(
                                (f) => f !== id,
                              );
                              next.form[gi].rows = next.form[gi].rows.filter(
                                (r) => r.length,
                              );
                              updateType(next);
                            }}
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  ))}
                  <Choice
                    label={t("addRow")}
                    value="__none"
                    options={[
                      { value: "__none", label: t("placeField") },
                      ...config.fields.map((f) => ({
                        value: f.id,
                        label: f.name,
                      })),
                    ]}
                    onChange={(id) => {
                      if (id !== "__none") place(id, group.id, -1);
                    }}
                  />
                  <Choice
                    label={t("addColumn")}
                    value="__none"
                    options={[
                      { value: "__none", label: t("placeField") },
                      ...config.fields.map((f) => ({
                        value: f.id,
                        label: f.name,
                      })),
                    ]}
                    onChange={(id) => {
                      if (id !== "__none")
                        place(id, group.id, group.rows.length ? 0 : -1);
                    }}
                  />
                  <div className="toolbar">
                    <button
                      className="secondary"
                      disabled={gi === 0}
                      onClick={() => {
                        const next = structuredClone(type);
                        [next.form[gi - 1], next.form[gi]] = [
                          next.form[gi],
                          next.form[gi - 1],
                        ];
                        updateType(next);
                      }}
                    >
                      {t("moveUp")}
                    </button>
                    <button
                      className="secondary"
                      onClick={() => {
                        const next = structuredClone(type);
                        next.form.splice(gi, 1);
                        updateType(next);
                      }}
                    >
                      {t("remove")}
                    </button>
                  </div>
                </div>
              ))}
              <button
                className="secondary"
                onClick={() =>
                  updateType({
                    ...type,
                    form: [
                      ...type.form,
                      { id: newId(), name: t("form"), rows: [] },
                    ],
                  })
                }
              >
                {t("addGroup")}
              </button>
              <button
                className="secondary"
                onClick={() => {
                  setPreview(!preview);
                  setPreviewValues(formDefaults(config, type));
                }}
              >
                {t("preview")}
              </button>
              {preview && (
                <ConfiguredFields
                  config={config}
                  type={type}
                  values={previewValues}
                  people={[]}
                  onChange={(id, value) =>
                    setPreviewValues((v) => ({ ...v, [id]: value }))
                  }
                />
              )}
            </>
          )}
        </>
      )}
      {!!issues.length && (
        <p role="alert">
          {t("issues")} · {issues.join(", ")}
        </p>
      )}
      {hasDraft && impact.currentData && (
        <div className="panel stack">
          <p>
            {t("impact")} · {impact.currentData.taskCount}
          </p>
          {impact.currentData.missingTypes.map((id) => (
            <Choice
              key={id}
              label={t("mapping") + " · " + id}
              value={types[id] ?? "__none"}
              options={[
                { value: "__none", label: t("none") },
                ...config.types.map((x) => ({ value: x.id, label: x.name })),
              ]}
              onChange={(v) =>
                setTypes((m) => {
                  const next = { ...m };
                  if (v === "__none") delete next[id];
                  else next[id] = v;
                  return next;
                })
              }
            />
          ))}
          {impact.currentData.missingStatuses.map((id) => (
            <Choice
              key={id}
              label={t("mapping") + " · " + id}
              value={statuses[id] ?? "__none"}
              options={[
                { value: "__none", label: t("none") },
                ...config.statuses.map((x) => ({ value: x.id, label: x.name })),
              ]}
              onChange={(v) =>
                setStatuses((m) => {
                  const next = { ...m };
                  if (v === "__none") delete next[id];
                  else next[id] = v;
                  return next;
                })
              }
            />
          ))}
        </div>
      )}
      <div className="toolbar">
        <button
          className="primary"
          disabled={saving.isLoading || publishing.isLoading}
          onClick={() => void save()}
        >
          {t("saveDraft")}
        </button>
        <button
          className="secondary"
          disabled={
            !hasDraft ||
            dirty ||
            !!issues.length ||
            saving.isLoading ||
            publishing.isLoading
          }
          onClick={() => void apply()}
        >
          {t("publish")}
        </button>
      </div>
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
