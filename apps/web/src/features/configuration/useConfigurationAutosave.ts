"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  configurationIssues,
  configurationSchema,
  type TaskConfiguration,
} from "@colen/shared";
import {
  configurationApi,
  type ConfigurationDraft,
} from "@/services/configurationApi";

type SaveState =
  "idle" | "pending" | "saving" | "saved" | "incomplete" | "mapping" | "error";
type Mapping = {
  types: Record<string, string>;
  statuses: Record<string, string>;
};
type Impact = {
  taskCount: number;
  missingTypes: string[];
  missingStatuses: string[];
};

export function useConfigurationAutosave(
  path: string,
  initial: ConfigurationDraft,
) {
  const [config, setConfig] = useState(initial.config);
  const [state, setState] = useState<SaveState>(
    initial.hasDraft ? "pending" : "idle",
  );
  const [impact, setImpact] = useState<Impact | null>(null);
  const [mappings, setMappings] = useState<Mapping>({
    types: {},
    statuses: {},
  });
  const latest = useRef(initial.config);
  const version = useRef(initial.version);
  const saved = useRef(JSON.stringify(initial.config));
  const needsPublish = useRef(false);
  const running = useRef(false);
  const mappingRef = useRef<Mapping>({ types: {}, statuses: {} });
  const [saveDraft] = configurationApi.useSaveConfigurationMutation();
  const [publish] = configurationApi.usePublishConfigurationMutation();
  const [getImpact] = configurationApi.useLazyConfigurationImpactQuery();

  const update = useCallback((mutator: (draft: TaskConfiguration) => void) => {
    const next = structuredClone(latest.current);
    mutator(next);
    if (JSON.stringify(next) === JSON.stringify(latest.current)) return;
    latest.current = next;
    needsPublish.current = true;
    mappingRef.current = { types: {}, statuses: {} };
    setMappings(mappingRef.current);
    setImpact(null);
    setConfig(next);
    setState("pending");
  }, []);

  const flush = useCallback(async () => {
    if (running.current || !needsPublish.current) return;
    running.current = true;
    try {
      while (needsPublish.current) {
        const snapshot = structuredClone(latest.current);
        const serialized = JSON.stringify(snapshot);
        if (
          !configurationSchema.safeParse(snapshot).success ||
          configurationIssues(snapshot).length
        ) {
          setState("incomplete");
          return;
        }
        setState("saving");
        if (saved.current !== serialized) {
          const result = await saveDraft({
            path,
            version: version.current,
            config: snapshot,
          }).unwrap();
          version.current = result.version;
          saved.current = serialized;
        }
        if (serialized !== JSON.stringify(latest.current)) continue;
        const affected = await getImpact(path, false).unwrap();
        if (serialized !== JSON.stringify(latest.current)) continue;
        const mapping = mappingRef.current;
        if (
          affected.missingTypes.some((id) => !mapping.types[id]) ||
          affected.missingStatuses.some((id) => !mapping.statuses[id])
        ) {
          setImpact(affected);
          setState("mapping");
          return;
        }
        await publish({ path, version: version.current, ...mapping }).unwrap();
        version.current++;
        if (serialized === JSON.stringify(latest.current)) {
          needsPublish.current = false;
          setImpact(null);
          setState("saved");
        }
      }
    } catch {
      setState("error");
    } finally {
      running.current = false;
    }
  }, [path, saveDraft, publish, getImpact]);

  useEffect(() => {
    const timer = setTimeout(() => {
      const active = document.activeElement;
      if (
        active instanceof HTMLElement &&
        active.closest("[data-configuration-workspace]") &&
        active.matches(
          'input:not([type="color"]):not([type="checkbox"]):not([type="radio"]), textarea, [contenteditable="true"]',
        )
      )
        return;
      void flush();
    }, 350);
    return () => clearTimeout(timer);
  }, [config, flush]);

  function setMapping(kind: keyof Mapping, id: string, value: string) {
    const next = structuredClone(mappingRef.current);
    if (value === "__none") delete next[kind][id];
    else next[kind][id] = value;
    mappingRef.current = next;
    setMappings(next);
    void flush();
  }

  return { config, update, state, impact, mappings, setMapping, flush };
}
