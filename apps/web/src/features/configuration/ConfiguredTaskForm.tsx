"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  fieldAccepts,
  fieldOnForm,
  formDefaults,
  ASSIGNEE_FIELD_ID,
  readOnlyValues,
  sameValue,
  taskForm,
  validateSubmission,
  withoutAssignee,
  type FieldValue,
  type TaskConfiguration,
} from "@colen/shared";
import { Choice } from "@/components/ui/Controls";
import { projectsApi } from "@/services/projectsApi";
import { tasksApi } from "@/services/tasksApi";
import { useWrite } from "@/hooks/useWrite";
import type { ProjectScope } from "@/layouts/Workspace";
import { ConfiguredFields } from "./ConfiguredFields";
import { typeOptions } from "./TaskTypeIcon";

export function ConfiguredTaskForm({
  scope,
  done,
  config,
}: {
  scope: ProjectScope;
  done: () => void;
  config: TaskConfiguration;
}) {
  const t = useTranslations("tasks"),
    c = useTranslations("configuration"),
    common = useTranslations("common");
  const [team, setTeam] = useState(
    scope.pair?.teamId ?? scope.project.teams[0]?.teamId ?? "",
  );
  const [typeId, setTypeId] = useState(config.types[0].id);
  const [formId, setFormId] = useState<string>();
  const forms = config.forms.filter((item) => item.typeId === typeId);
  const formOf = (selected: { typeId: string; formId?: string }) => {
    const found = taskForm(config, selected);
    return scope.project.permissions.includes("ASSIGN_TASK") ? found : withoutAssignee(found);
  };
  const form = formOf({ typeId, formId });
  const [values, setValues] = useState<Record<string, FieldValue>>(() =>
    formDefaults(form),
  );
  // Read-only answers always follow the form, also when an admin changes it meanwhile.
  const answers = { ...values, ...readOnlyValues(form) };
  const [system, setSystem] = useState({ title: "", summary: "" });
  const [sprint, setSprint] = useState("none");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const path = scope.projectApiPath + "/teams/" + team;
  const members = projectsApi.useAssigneesQuery(path, { skip: !team });
  const canPlan =
    scope.project.permissions.includes("MANAGE_SPRINT_TASKS") &&
    scope.project.permissions.includes("VIEW_SPRINT") &&
    scope.activeSection !== "backlog";
  const sprints = tasksApi.useSprintsQuery(path, { skip: !team || !canPlan });
  const { write, isLoading } = useWrite();
  function selectForm(nextTypeId: string, nextFormId?: string) {
    const next = formOf({ typeId: nextTypeId, formId: nextFormId });
    setTypeId(nextTypeId);
    setFormId(nextFormId);
    // Answers people gave to fields both forms share are kept, untouched defaults are not.
    const defaults = formDefaults(form);
    setValues((old) =>
      Object.fromEntries(
        Object.entries(formDefaults(next)).map(([id, value]) => {
          const field = config.fields.find((item) => item.id === id);
          const kept =
            field &&
            !sameValue(old[id], defaults[id]) &&
            fieldAccepts(fieldOnForm(next, field), old[id]);
          return [id, kept ? old[id] : value];
        }),
      ),
    );
    setErrors({});
  }
  return (
    <form
      className="stack"
      onSubmit={async (event) => {
        event.preventDefault();
        const found = validateSubmission(config, form, { ...system, values: answers });
        setErrors(found);
        if (Object.keys(found).length) return;
        await write(
          {
            url: path + "/tasks",
            method: "POST",
            data: {
              title: system.title.trim(),
              description: system.summary.trim() || null,
              typeId,
              ...(forms.length ? { formId: form.id } : {}),
              values: answers,
              ...(sprint !== "none" ? { sprintId: sprint } : {}),
            },
          },
          done,
        );
      }}
    >
      <Choice
        label={t("team")}
        value={team}
        disabled={!!scope.pair && scope.activeSection !== "list"}
        options={scope.project.teams.map((p) => ({
          value: p.teamId,
          label: p.name,
        }))}
        onChange={(v) => {
          setTeam(v);
          // People are chosen from the members of the team.
          setValues((old) => ASSIGNEE_FIELD_ID in old ? { ...old, [ASSIGNEE_FIELD_ID]: null } : old);
          setSprint("none");
        }}
      />
      <Choice
        label={c("types")}
        value={typeId}
        options={typeOptions(config.types)}
        onChange={(id) => selectForm(id)}
      />
      {forms.length > 1 && (
        <Choice
          label={c("form")}
          value={form.id}
          options={forms.map((item) => ({ value: item.id, label: item.name }))}
          onChange={(id) => selectForm(typeId, id)}
        />
      )}
      <ConfiguredFields
        key={form.id}
        config={config}
        form={form}
        values={answers}
        people={members.currentData ?? []}
        system={system}
        errors={errors}
        uploadPath={path}
        onSystemChange={(patch) => setSystem((old) => ({ ...old, ...patch }))}
        onChange={(id, value) => setValues((old) => ({ ...old, [id]: value }))}
      />
      {canPlan && (
        <Choice
          label={t("sprint")}
          value={sprint}
          options={[
            { value: "none", label: t("backlog") },
            ...(sprints.currentData ?? [])
              .filter((s) => s.state !== "COMPLETED")
              .map((s) => ({ value: s.id, label: s.name })),
          ]}
          onChange={setSprint}
        />
      )}
      {Object.keys(errors).length > 0 && <p role="alert">{c("submissionInvalid")}</p>}
      <div className="toolbar">
        <button type="button" className="secondary" onClick={done}>
          {common("cancel")}
        </button>
        <button className="primary" disabled={isLoading || !team}>
          {common("save")}
        </button>
      </div>
    </form>
  );
}
