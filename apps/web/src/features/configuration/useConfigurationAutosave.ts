"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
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
  "idle" | "pending" | "saving" | "saved" | "incomplete" | "inUse" | "error";
type MissingReferences = { types: string[]; statuses: string[] };

function changedTypeIds(previous: TaskConfiguration, next: TaskConfiguration) {
  const oldFields = new Map(previous.fields.map((field) => [field.id, JSON.stringify(field)]));
  const changedFields = new Set(
    next.fields.filter((field) => oldFields.get(field.id) !== JSON.stringify(field)).map((field) => field.id),
  );
  for (const field of previous.fields)
    if (!next.fields.some((item) => item.id === field.id)) changedFields.add(field.id);
  return next.types.filter((type) =>
    JSON.stringify(type) !== JSON.stringify(previous.types.find((item) => item.id === type.id)) ||
    type.form.some((group) => group.rows.some((row) => row.some((id) => changedFields.has(id)))),
  ).map((type) => type.id);
}

export function useConfigurationAutosave(
  path: string,
  initial: ConfigurationDraft,
) {
  const t = useTranslations("configuration");
  const [config, setConfig] = useState(initial.config);
  const [savingTypeIds, setSavingTypeIds] = useState<string[]>([]);
  const [state, setState] = useState<SaveState>(
    initial.hasDraft ? "pending" : "idle",
  );
  const [missing, setMissing] = useState<MissingReferences | null>(null);
  const latest = useRef(initial.config);
  const version = useRef(initial.version);
  const saved = useRef(JSON.stringify(initial.config));
  const lastPublished = useRef(structuredClone(initial.config));
  const needsPublish = useRef(false);
  const running = useRef(false);
  const blocked = useRef(false);
  const [saveDraft] = configurationApi.useSaveConfigurationMutation();
  const [publish] = configurationApi.usePublishConfigurationMutation();
  const [getImpact] = configurationApi.useLazyConfigurationImpactQuery();

  useEffect(() => {
    if (!initial.hasDraft) return;
    let cancelled = false;
    void getImpact(path, true).unwrap().then((affected) => {
      if (cancelled || needsPublish.current) return;
      if (affected.missingTypes.length || affected.missingStatuses.length) {
        needsPublish.current = true;
        blocked.current = true;
        setMissing({ types: affected.missingTypes, statuses: affected.missingStatuses });
        setState("inUse");
      }
    }).catch(() => undefined);
    return () => { cancelled = true; };
  }, [initial.hasDraft, path, getImpact]);

  const update = useCallback((mutator: (draft: TaskConfiguration) => void) => {
    const next = structuredClone(latest.current);
    mutator(next);
    if (JSON.stringify(next) === JSON.stringify(latest.current)) return;
    latest.current = next;
    needsPublish.current = true;
    blocked.current = false;
    setMissing(null);
    setConfig(next);
    setState("pending");
  }, []);

  const flush = useCallback(async () => {
    if (running.current || blocked.current || !needsPublish.current) return;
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
          toast.error(t("invalid"));
          return;
        }
        setSavingTypeIds(changedTypeIds(lastPublished.current, snapshot));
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
        if (
          affected.missingTypes.length || affected.missingStatuses.length
        ) {
          blocked.current = true;
          setMissing({ types: affected.missingTypes, statuses: affected.missingStatuses });
          setState("inUse");
          return;
        }
        await publish({ path, version: version.current, types: {}, statuses: {} }).unwrap();
        version.current++;
        lastPublished.current = snapshot;
        if (serialized === JSON.stringify(latest.current)) {
          needsPublish.current = false;
          setMissing(null);
          setState("saved");
          toast.success(t("saved"));
        }
      }
    } catch {
      blocked.current = false;
      setState("error");
      toast.error(t("saveError"), {
        action: {
          label: t("retry"),
          onClick: () => setState("pending"),
        },
      });
    } finally {
      running.current = false;
      setSavingTypeIds([]);
    }
  }, [path, saveDraft, publish, getImpact, t]);

  const applyMappings = useCallback(async (
    types: Record<string, string>,
    statuses: Record<string, string>,
  ) => {
    if (running.current || saved.current !== JSON.stringify(latest.current)) return;
    running.current = true;
    setSavingTypeIds([...new Set(Object.values(types))]);
    setState("saving");
    try {
      await publish({ path, version: version.current, types, statuses }).unwrap();
      version.current++;
      lastPublished.current = structuredClone(latest.current);
      blocked.current = false;
      needsPublish.current = saved.current !== JSON.stringify(latest.current);
      setMissing(null);
      setState(needsPublish.current ? "pending" : "saved");
      toast.success(t("saved"));
    } catch {
      blocked.current = true;
      setState("inUse");
      toast.error(t("saveError"));
    } finally {
      running.current = false;
      setSavingTypeIds([]);
    }
  }, [path, publish, t]);

  useEffect(() => {
    if (state !== "pending") return;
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
  }, [config, flush, state]);

  return { config, update, state, flush, missing, applyMappings, savingTypeIds };
}
