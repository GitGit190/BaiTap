"use client";
import { useState } from "react";
import { useLocale } from "next-intl";
import { CheckCircledIcon, Pencil2Icon, RocketIcon } from "@radix-ui/react-icons";
import { legacyConfiguration } from "@colen/shared";
import { Choice } from "@/components/ui/Controls";
import { Modal } from "@/components/ui/Modal";
import { QueryState } from "@/components/ui/QueryState";
import { configurationApi } from "@/services/configurationApi";
import { useConfigurationEditor } from "./ConfigurationProvider";
import { ConfigurationSavingIndicator } from "./ConfigurationSavingIndicator";
import { configurationChanges } from "./configuration-changes";
import styles from "./draft-bar.module.css";

/** Edits stay in a draft. This bar applies or discards them. */
export function DraftBar() {
  const { t, hasDraft, state, issues, flush, discard, busy } = useConfigurationEditor();
  const [dialog, setDialog] = useState<"apply" | "discard">();
  const saving = state === "pending" || state === "saving";
  return (
    <div className={styles.bar} data-draft={hasDraft} role="region" aria-label={t("draft")}>
      <span className={styles.icon} aria-hidden>{hasDraft ? <Pencil2Icon /> : <CheckCircledIcon />}</span>
      <div className={styles.text} aria-live="polite">
        <strong>{t(hasDraft ? "draftPending" : "draftApplied")}</strong>
        <span>{t(hasDraft ? "draftPendingHint" : "draftAppliedHint")}</span>
      </div>
      {saving && <ConfigurationSavingIndicator />}
      {hasDraft && <>
        <button type="button" className="secondary" disabled={busy || saving}
          onClick={() => setDialog("discard")}>{t("discardDraft")}</button>
        <button type="button" className="primary" disabled={busy || !!issues.length}
          onClick={() => void flush().then((saved) => saved && setDialog("apply"))}>
          <RocketIcon aria-hidden /> {t("publish")}
        </button>
      </>}
      {!!issues.length && <ul className={styles.issues} role="alert">
        {issues.map((issue) => <li key={issue}>{t("issue_" + issue)}</li>)}
      </ul>}
      {dialog === "apply" && <ApplyDialog close={() => setDialog(undefined)} />}
      {dialog === "discard" && (
        <Modal title={t("discardDraft")} alert close={() => setDialog(undefined)}>
          <p>{t("confirmDiscard")}</p>
          <div className="flex justify-end gap-2">
            <button type="button" className="secondary" onClick={() => setDialog(undefined)}>{t("cancel")}</button>
            <button type="button" className="secondary destructive" disabled={busy}
              onClick={() => void discard().then((done) => done && setDialog(undefined))}>
              {t("discardDraft")}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function ApplyDialog({ close }: { close: () => void }) {
  const { t, path, config, apply, busy } = useConfigurationEditor();
  const locale = useLocale();
  const impact = configurationApi.useConfigurationImpactQuery(path, { refetchOnMountOrArgChange: true });
  const current = configurationApi.useConfigurationQuery(path);
  const [types, setTypes] = useState<Record<string, string>>({});
  const [statuses, setStatuses] = useState<Record<string, string>>({});
  if (impact.error || impact.isFetching || !impact.currentData || current.error || !current.currentData)
    return <Modal title={t("applyTitle")} close={close}>
      <QueryState query={current.error || !current.currentData ? current : impact} />
    </Modal>;
  const { missingTypes, missingStatuses, taskCount, strandedCount, strandedTasks } = impact.currentData;
  const active = current.currentData.config ?? legacyConfiguration();
  const changes = configurationChanges(active, config);
  const nameOf = (list: { id: string; name: string }[], id: string) =>
    list.find((item) => item.id === id)?.name ?? id;
  const ready = missingTypes.every((id) => types[id]) && missingStatuses.every((id) => statuses[id]);
  return (
    <Modal title={t("applyTitle")} close={close}>
      <div className="stack">
        <p>{t("applyDescription", { count: taskCount.toLocaleString(locale) })}</p>
        {changes.length > 0 && (
          <ul className={styles.changes}>
            {changes.map((change, index) => (
              <li key={index}>
                <span data-action={change.action}>{t("change_" + change.action)}</span>
                {t(change.section)} · <strong>{change.name}</strong>
              </li>
            ))}
          </ul>
        )}
        {strandedCount > 0 && (
          <div className={styles.warning} role="alert">
            <p>{t("strandedTasks", { count: strandedCount })}</p>
            <ul>{strandedTasks.map((task) => <li key={task.id}>{task.code} · {task.title}</li>)}</ul>
          </div>
        )}
        {(missingTypes.length > 0 || missingStatuses.length > 0) && <p>{t("mappingDescription")}</p>}
        {missingTypes.map((id) => (
          <Choice key={id} label={t("mapType", { name: nameOf(active.types, id) })} value={types[id] ?? ""}
            options={config.types.map((item) => ({ value: item.id, label: item.name }))}
            onChange={(value) => setTypes((old) => ({ ...old, [id]: value }))} />
        ))}
        {missingStatuses.map((id) => (
          <Choice key={id} label={t("mapStatus", { name: nameOf(active.statuses, id) })} value={statuses[id] ?? ""}
            options={config.statuses.map((item) => ({ value: item.id, label: item.name }))}
            onChange={(value) => setStatuses((old) => ({ ...old, [id]: value }))} />
        ))}
        <div className="flex justify-end gap-2">
          <button type="button" className="secondary" onClick={close}>{t("cancel")}</button>
          <button type="button" className="primary" disabled={!ready || busy}
            onClick={() => void apply(types, statuses).then((done) => done && close())}>
            {t("publish")}
          </button>
        </div>
      </div>
    </Modal>
  );
}
