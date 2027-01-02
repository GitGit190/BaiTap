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
  referencedFieldIds,
} from "@colen/shared";
import { QueryState } from "@/components/ui/QueryState";
import {
  configurationApi,
  type ConfigurationDraft,
  type ConfigurationTarget,
} from "@/services/configurationApi";
import { useConfigurationAutosave } from "./useConfigurationAutosave";
import { ConfigurationImpactToast } from "./ConfigurationImpactAlert";
import { DraftBar } from "./DraftBar";
import type { ProjectScope } from "@/layouts/Workspace";

export const newId = () => crypto.randomUUID();

function useEditorState(path: string, initial: ConfigurationDraft) {
  const t = useTranslations("configuration");
  const { config, update, state, flush, hasDraft, busy, apply, discard, savingTypeIds, savingFormIds } =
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
  const issues = configurationIssues(config);
  const type =
    config.types.find((item) => item.id === typeId) ?? config.types[0];
  return {
    t,
    config,
    update,
    type,
    typeId,
    setTypeId,
    issues,
    path,
    impactTarget,
    setImpactTarget,
    showColorImpact: setColorImpactTarget,
    colorImpactTarget,
    usedTypeIds: initial.usedTypeIds,
    usedFieldIds: [...new Set([...initial.usedFieldIds, ...referencedFieldIds(config)])],
    state,
    flush,
    hasDraft,
    busy,
    apply,
    discard,
    savingTypeIds,
    savingFormIds,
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
    impactTarget,
    colorImpactTarget,
    flush,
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
        <DraftBar />
        {children}
      </div>
    </EditorContext.Provider>
  );
}
