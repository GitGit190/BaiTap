"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  formDefaults,
  priority,
  validateFieldValues,
  type FieldValue,
  type TaskConfiguration,
} from "@colen/shared";
import { Choice } from "@/components/ui/Controls";
import { projectsApi } from "@/services/projectsApi";
import { tasksApi } from "@/services/tasksApi";
import { useWrite } from "@/hooks/useWrite";
import type { ProjectScope } from "@/layouts/Workspace";
import { ConfiguredFields } from "./ConfiguredFields";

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
  const type = config.types.find((item) => item.id === typeId)!;
  const [values, setValues] = useState<Record<string, FieldValue>>(() =>
    formDefaults(config, type),
  );
  const [title, setTitle] = useState(""),
    [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState(""),
    [priorityValue, setPriority] = useState("MEDIUM");
  const [assignee, setAssignee] = useState("none"),
    [sprint, setSprint] = useState("none");
  const [invalid, setInvalid] = useState(false);
  const path = scope.projectApiPath + "/teams/" + team;
  const members = projectsApi.useAssigneesQuery(path, { skip: !team });
  const canPlan =
    scope.project.permissions.includes("MANAGE_SPRINT_TASKS") &&
    scope.project.permissions.includes("VIEW_SPRINT") &&
    scope.activeSection !== "backlog";
  const sprints = tasksApi.useSprintsQuery(path, { skip: !team || !canPlan });
  const { write, isLoading } = useWrite();
  return (
    <form
      className="stack"
      onSubmit={async (event) => {
        event.preventDefault();
        if (
          !title.trim() ||
          Object.keys(validateFieldValues(config, type, values)).length
        ) {
          setInvalid(true);
          return;
        }
        await write(
          {
            url: path + "/tasks",
            method: "POST",
            data: {
              title: title.trim(),
              description: description || null,
              dueDate: dueDate || null,
              priority: priority.parse(priorityValue),
              typeId,
              values,
              ...(assignee !== "none" ? { assigneeId: assignee } : {}),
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
          setAssignee("none");
          setSprint("none");
        }}
      />
      <Choice
        label={c("type")}
        value={typeId}
        options={config.types.map((item) => ({
          value: item.id,
          label: item.name,
          textColor: item.color,
        }))}
        onChange={(v) => {
          const next = config.types.find((item) => item.id === v)!;
          setTypeId(v);
          setValues(formDefaults(config, next));
          setInvalid(false);
        }}
      />
      <label>
        {t("title")}
        <input
          required
          maxLength={255}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </label>
      <label>
        {t("description")}
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </label>
      <Choice
        label={t("priority")}
        value={priorityValue}
        options={priority.options.map((v) => ({ value: v, label: t(v) }))}
        onChange={setPriority}
      />
      <label>
        {t("dueDate")}
        <input
          type="date"
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
        />
      </label>
      <ConfiguredFields
        config={config}
        type={type}
        values={values}
        people={members.currentData ?? []}
        onChange={(id, value) => setValues((old) => ({ ...old, [id]: value }))}
      />
      {scope.project.permissions.includes("ASSIGN_TASK") && (
        <Choice
          label={t("assignee")}
          value={assignee}
          options={[
            { value: "none", label: t("unassigned") },
            ...(members.currentData ?? []).map((p) => ({
              value: p.id,
              label: p.displayName,
            })),
          ]}
          onChange={setAssignee}
        />
      )}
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
      {invalid && <p role="alert">{c("invalid")}</p>}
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
