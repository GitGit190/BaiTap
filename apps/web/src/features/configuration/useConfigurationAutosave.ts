"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  configurationSchema,
  customFieldIds,
  removeInvalidConditions,
  removeInvalidDefaults,
  type TaskConfiguration,
} from "@colen/shared";
import {
  configurationApi,
  type ConfigurationDraft,
} from "@/services/configurationApi";

type SaveState =
  "idle" | "pending" | "saving" | "saved" | "incomplete" | "error";

type SavingIds = { types: string[]; forms: string[] };
const nothingSaving: SavingIds = { types: [], forms: [] };

/** IDs of items that were added or edited since the previous configuration. */
function changedIds(previous: { id: string }[], next: { id: string }[]) {
  const old = new Map(previous.map((item) => [item.id, JSON.stringify(item)]));
  return next
    .filter((item) => old.get(item.id) !== JSON.stringify(item))
    .map((item) => item.id);
}

function changedItems(previous: TaskConfiguration, next: TaskConfiguration): SavingIds {
  const fields = new Set(changedIds(previous.fields, next.fields));
  const forms = new Set(changedIds(previous.forms, next.forms));
  for (const form of next.forms)
    if (customFieldIds(form).some((id) => fields.has(id))) forms.add(form.id);
  return { types: changedIds(previous.types, next.types), forms: [...forms] };
}

/** Saves edits to the draft. They only reach work items once the draft is applied. */
export function useConfigurationAutosave(
  path: string,
  initial: ConfigurationDraft,
) {
  const t = useTranslations("configuration");
  const [config, setConfig] = useState(initial.config);
  const [hasDraft, setHasDraft] = useState(initial.hasDraft);
  const [saving, setSaving] = useState(nothingSaving);
  const [busy, setBusy] = useState(false);
  const [state, setState] = useState<SaveState>("idle");
  const latest = useRef(initial.config);
  const version = useRef(initial.version);
  const saved = useRef(initial.config);
  const running = useRef<Promise<boolean>>(null);
  const [saveDraft] = configurationApi.useSaveConfigurationMutation();
  const [discardDraft] = configurationApi.useDiscardConfigurationMutation();
  const [publish] = configurationApi.usePublishConfigurationMutation();

  const update = useCallback((mutator: (draft: TaskConfiguration) => void) => {
    const next = structuredClone(latest.current);
    mutator(next);
    removeInvalidDefaults(next);
    removeInvalidConditions(next);
    if (JSON.stringify(next) === JSON.stringify(latest.current)) return;
    latest.current = next;
    setConfig(next);
    setHasDraft(true);
    setState("pending");
  }, []);

  /** Resolves to whether the server has the latest edits. */
  const flush = useCallback((): Promise<boolean> => {
    async function save() {
      while (JSON.stringify(saved.current) !== JSON.stringify(latest.current)) {
        const snapshot = latest.current;
        if (!configurationSchema.safeParse(snapshot).success) {
          setState("incomplete");
          toast.error(t("invalid"));
          return false;
        }
        setSaving(changedItems(saved.current, snapshot));
        setState("saving");
        try {
          const result = await saveDraft({
            path,
            version: version.current,
            config: snapshot,
          }).unwrap();
          version.current = result.version;
          saved.current = snapshot;
          if (snapshot !== latest.current) continue;
          setHasDraft(result.hasDraft);
          setState("saved");
          toast.success(t("draftSaved"), { id: "configuration-draft" });
        } catch {
          setState("error");
          toast.error(t("saveError"), {
            action: { label: t("retry"), onClick: () => setState("pending") },
          });
          return false;
        }
      }
      setState((current) => (current === "pending" ? "saved" : current));
      return true;
    }
    running.current ??= save().finally(() => {
      running.current = null;
      setSaving(nothingSaving);
    });
    return running.current;
  }, [path, saveDraft, t]);

  /** Runs a command on the saved draft and reports whether it succeeded. */
  const run = useCallback(async (command: () => Promise<void>, done: string) => {
    setBusy(true);
    try {
      await command();
      setHasDraft(false);
      setState("idle");
      toast.success(t(done));
      return true;
    } catch {
      toast.error(t("saveError"));
      return false;
    } finally {
      setBusy(false);
    }
  }, [t]);

  const apply = useCallback((types: Record<string, string>, statuses: Record<string, string>) =>
    run(async () => {
      await publish({ path, version: version.current, types, statuses }).unwrap();
      version.current++;
    }, "applied"), [path, publish, run]);

  const discard = useCallback(() => run(async () => {
    const result = await discardDraft({ path, version: version.current }).unwrap();
    version.current = result.version;
    latest.current = saved.current = result.config;
    setConfig(result.config);
  }, "draftDiscarded"), [path, discardDraft, run]);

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

  return {
    config, update, state, flush, hasDraft, busy, apply, discard,
    savingTypeIds: saving.types, savingFormIds: saving.forms,
  };
}
