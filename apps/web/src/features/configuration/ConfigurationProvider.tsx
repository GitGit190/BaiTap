"use client";
import { createContext, useContext, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  configurationIssues,
  type CustomField,
  type FieldValue,
  type TaskConfiguration,
  type ConfigTaskType,
} from "@colen/shared";
import { Choice } from "@/components/ui/Controls";
import { QueryState } from "@/components/ui/QueryState";
import {
  configurationApi,
  type ConfigurationDraft,
} from "@/services/configurationApi";
import type { ProjectScope } from "@/layouts/Workspace";

export const newId = () => crypto.randomUUID();

function useEditorState(path: string, initial: ConfigurationDraft) {
  const t = useTranslations("configuration");
  const [config, setConfig] = useState(initial.config);
  const [version, setVersion] = useState(initial.version);
  const [saved, setSaved] = useState(JSON.stringify(initial.config));
  const [hasDraft, setHasDraft] = useState(initial.hasDraft);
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
  return {
    t,
    config,
    update,
    type,
    updateType,
    field,
    fieldId,
    setFieldId,
    updateField,
    typeId,
    setTypeId,
    preview,
    setPreview,
    previewValues,
    setPreviewValues,
    place,
    issues,
    hasDraft,
    impact,
    types,
    setTypes,
    statuses,
    setStatuses,
    saving,
    publishing,
    save,
    apply,
    dirty,
  };
}
type EditorState = ReturnType<typeof useEditorState>;
const EditorContext = createContext<EditorState | null>(null);

export function useConfigurationEditor() {
  const state = useContext(EditorContext);
  if (!state) throw new Error("Configuration editor context is required");
  return state;
}

export const configurationSections = ["overview", "form", "workflow"] as const;

export function ConfigurationProvider({
  projectApiPath,
  project,
  children,
}: ProjectScope & { children: ReactNode }) {
  const query = configurationApi.useConfigurationDraftQuery(projectApiPath);
  if (query.error || !query.currentData) return <QueryState query={query} />;
  return (
    <ConfigurationWorkspace
      key={projectApiPath}
      path={projectApiPath}
      projectKey={project.key}
      initial={query.currentData}
    >
      {children}
    </ConfigurationWorkspace>
  );
}

function ConfigurationWorkspace({
  path,
  projectKey,
  initial,
  children,
}: {
  path: string;
  projectKey: string;
  initial: ConfigurationDraft;
  children: ReactNode;
}) {
  const state = useEditorState(path, initial);
  const {
    t,
    config,
    issues,
    hasDraft,
    impact,
    types,
    setTypes,
    statuses,
    setStatuses,
    saving,
    publishing,
    save,
    apply,
    dirty,
  } = state;
  const pathname = usePathname();
  const root = `/projects/${projectKey}/settings/configuration`;
  return (
    <EditorContext.Provider value={state}>
      <div className="stack">
        <nav className="toolbar" aria-label={t("title")}>
          {configurationSections.map((section) => (
            <Link
              key={section}
              href={section === "overview" ? root : `${root}/${section}`}
              aria-current={
                pathname ===
                (section === "overview" ? root : `${root}/${section}`)
                  ? "page"
                  : undefined
              }
              className={
                pathname ===
                (section === "overview" ? root : `${root}/${section}`)
                  ? "primary"
                  : "secondary"
              }
            >
              {t(section)}
            </Link>
          ))}
        </nav>
        {children}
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
                  ...config.statuses.map((x) => ({
                    value: x.id,
                    label: x.name,
                  })),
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
    </EditorContext.Provider>
  );
}
