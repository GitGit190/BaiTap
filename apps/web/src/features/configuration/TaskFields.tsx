"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  customFieldIds,
  enforcedRequiredIds,
  ASSIGNEE_FIELD_ID,
  hiddenFieldIds,
  isEmptyValue,
  taskFieldIds,
  taskValues,
  lockedFieldIds,
  sameValue,
  validateFieldValues,
  type FieldValue,
  type TaskCard,
} from "@colen/shared";
import { QueryState } from "@/components/ui/QueryState";
import { configurationApi } from "@/services/configurationApi";
import { projectsApi } from "@/services/projectsApi";
import { useWrite } from "@/hooks/useWrite";
import { ConfiguredFields } from "./ConfiguredFields";

/** The custom fields of a task, in the layout of the form it was created from. */
export function TaskFields({ task, teamPath, editable, busy }: {
  task: TaskCard;
  teamPath: string;
  editable: boolean;
  busy: boolean;
}) {
  const c = useTranslations("common");
  const query = configurationApi.useTaskConfigurationQuery(task.id);
  const people = projectsApi.useAssigneesQuery(teamPath);
  const [edits, setEdits] = useState<Record<string, FieldValue>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const { write, isLoading } = useWrite();
  if (query.error || query.currentData === undefined) return <QueryState query={query} />;
  if (!query.currentData || !task.configured) return null;
  const { config, form, canAssign } = query.currentData;
  const ids = customFieldIds(form);
  if (ids.every((id) => taskFieldIds.includes(id))) return null;
  const current = taskValues(task);
  const saved = Object.fromEntries(ids.map((id) => [id, current[id] ?? null]));
  const values = { ...saved, ...edits };
  const required = enforcedRequiredIds(form, saved, values);
  const changed = ids.filter((id) => !sameValue(saved[id], values[id]));
  // The drawer shows these above the form, unless an answer makes an empty one required.
  const omitIds = taskFieldIds.filter((id) => !required.includes(id) || !isEmptyValue(saved[id]));
  const reset = () => {
    setEdits({});
    setErrors({});
  };
  return (
    <form className="stack" onSubmit={(event) => {
      event.preventDefault();
      const hidden = hiddenFieldIds(form, values);
      const found = Object.fromEntries(
        Object.entries(validateFieldValues(config, form, values, required)).filter(
          ([id, error]) => !hidden.includes(id) && (error === "REQUIRED_FIELD" || changed.includes(id)),
        ),
      );
      setErrors(found);
      if (Object.keys(found).length) return;
      void write({
        url: "/tasks/" + task.id + "/configured-values",
        method: "PATCH",
        version: task.version,
        data: Object.fromEntries(
          changed.filter((id) => !hidden.includes(id)).map((id) => [id, values[id]]),
        ),
      }, reset);
    }}>
      <h3>{form.name}</h3>
      <ConfiguredFields
        config={config}
        form={form}
        values={values}
        people={people.currentData ?? []}
        disabled={!editable || isLoading}
        requiredIds={required}
        omitIds={omitIds}
        lockedIds={[...lockedFieldIds(config, form, saved), ...(canAssign ? [] : [ASSIGNEE_FIELD_ID])]}
        errors={errors}
        uploadPath={teamPath}
        taskId={task.id}
        onChange={(id, value) => setEdits((old) => ({ ...old, [id]: value }))}
      />
      {changed.length > 0 && (
        <div className="flex justify-end gap-2">
          <button type="button" className="secondary" disabled={isLoading} onClick={reset}>{c("cancel")}</button>
          <button className="primary" disabled={isLoading || busy}>{c("save")}</button>
        </div>
      )}
    </form>
  );
}
