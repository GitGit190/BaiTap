"use client";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useTranslations } from "next-intl";
import {
  configurationIssues,
  type CustomField,
  type FieldValue,
  type ConfigTaskType,
} from "@colen/shared";
import { QueryState } from "@/components/ui/QueryState";
import {
  configurationApi,
  type ConfigurationDraft,
  type ConfigurationTarget,
} from "@/services/configurationApi";
import { useConfigurationAutosave } from "./useConfigurationAutosave";
import { ConfigurationImpactToast } from "./ConfigurationImpactAlert";
import { ConfigurationMappings } from "./ConfigurationMappings";
import type { ProjectScope } from "@/layouts/Workspace";

export const newId = () => crypto.randomUUID();

function useEditorState(path: string, initial: ConfigurationDraft) {
  const t = useTranslations("configuration");
  const { config, update, state, flush, missing, applyMappings } =
    useConfigurationAutosave(path, initial);
  const [impactTarget, setImpactTarget] = useState<ConfigurationTarget | null>(
    null,
  );
  const [colorImpactTarget, setColorImpactTarget] =
    useState<ConfigurationTarget | null>(null);
  useEffect(() => {
    if (!colorImpactTarget) return;
    const timer = setTimeout(() => setColorImpactTarget(null), 5000);
    return () => clearTimeout(timer);
  }, [colorImpactTarget]);
  const [typeId, setTypeId] = useState(initial.config.types[0].id);
  const [fieldId, setFieldId] = useState(initial.config.fields[0]?.id ?? "");
  const [preview, setPreview] = useState(false);
  const [previewValues, setPreviewValues] = useState<
    Record<string, FieldValue>
  >({});
  const issues = configurationIssues(config);
  const type =
    config.types.find((item) => item.id === typeId) ?? config.types[0];
  const field =
    config.fields.find((item) => item.id === fieldId) ?? config.fields[0];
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
    path,
    impactTarget,
    setImpactTarget,
    showColorImpact: setColorImpactTarget,
    colorImpactTarget,
    usedTypeIds: initial.usedTypeIds,
    state,
    flush,
    missing,
    applyMappings,
  };
}
type EditorState = ReturnType<typeof useEditorState>;
const EditorContext = createContext<EditorState | null>(null);

export function useConfigurationEditor() {
  const state = useContext(EditorContext);
  if (!state) throw new Error("Configuration editor context is required");
  return state;
}

export function ConfigurationProvider({
  projectApiPath,
  children,
}: ProjectScope & { children: ReactNode }) {
  const query = configurationApi.useConfigurationDraftQuery(projectApiPath);
  if (query.error || !query.currentData) return <QueryState query={query} />;
  return (
    <ConfigurationWorkspace
      key={projectApiPath}
      path={projectApiPath}
      initial={query.currentData}
    >
      {children}
    </ConfigurationWorkspace>
  );
}

function ConfigurationWorkspace({
  path,
  initial,
  children,
}: {
  path: string;
  initial: ConfigurationDraft;
  children: ReactNode;
}) {
  const state = useEditorState(path, initial);
  const {
    t,
    issues,
    impactTarget,
    colorImpactTarget,
    state: saveState,
    flush,
    missing,
    applyMappings,
    config,
    path: projectPath,
  } = state;
  return (
    <EditorContext.Provider value={state}>
      <div
        className="stack"
        data-configuration-workspace
        onBlurCapture={() => {
          setTimeout(() => void flush(), 0);
        }}
      >
        {impactTarget && <ConfigurationImpactToast target={impactTarget} />}
        {colorImpactTarget && (
          <ConfigurationImpactToast target={colorImpactTarget} />
        )}
        {children}
        {!!issues.length && (
          <p role="alert">
            {t("issues")} · {issues.join(", ")}
          </p>
        )}
        {saveState === "inUse" && missing && (
          <ConfigurationMappings
            key={JSON.stringify(missing)}
            path={projectPath}
            config={config}
            missing={missing}
            apply={(types, statuses) => void applyMappings(types, statuses)}
          />
        )}
        {saveState === "saving" && <p role="status">{t("saving")}</p>}
        {saveState === "saved" && <p role="status">{t("saved")}</p>}
        {saveState === "incomplete" && <p role="alert">{t("invalid")}</p>}
        {saveState === "error" && (
          <div role="alert">
            <p>{t("saveError")}</p>
            <button
              type="button"
              className="secondary"
              onClick={() => void flush()}
            >
              {t("retry")}
            </button>
          </div>
        )}
      </div>
    </EditorContext.Provider>
  );
}
