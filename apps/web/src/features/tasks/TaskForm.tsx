import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { priority, taskFields, type Task } from "@colen/shared";
import { Choice } from "@/components/ui/Controls";
import type { ProjectScope } from "@/layouts/Workspace";
import { projectsApi } from "@/services/projectsApi";
import { tasksApi } from "@/services/tasksApi";
import { useWrite } from "@/hooks/useWrite";
export function TaskForm({
  scope,
  task,
  done,
}: {
  scope: ProjectScope;
  task?: Task;
  done: () => void;
}) {
  const t = useTranslations("tasks"),
    c = useTranslations("common");
  const { projectApiPath, pair, project } = scope;
  const [team, setTeam] = useState(
    task?.teamId ?? pair?.teamId ?? project.teams[0]?.teamId,
  );
  const url = projectApiPath + "/teams/" + team;
  const assign = !task && project.permissions.includes("ASSIGN_TASK");
  const plan =
    !task &&
    project.permissions.includes("VIEW_SPRINT") &&
    project.permissions.includes("MANAGE_SPRINT_TASKS") &&
    scope.activeSection !== "backlog";
  const members = projectsApi.useAssigneesQuery(url, { skip: !assign });
  const sprints = tasksApi.useSprintsQuery(url, { skip: !plan });
  const { write, isLoading } = useWrite();
  const {
    register,
    control,
    setValue,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(taskFields),
    defaultValues: {
      title: task?.title ?? "",
      description: task?.description ?? "",
      dueDate: task?.dueDate ?? null,
      priority: task?.priority ?? "MEDIUM",
    },
  });
  const values = useWatch({ control });
  return (
    <form
      className="stack edit-form-grid"
      onSubmit={handleSubmit(async (data) => {
        await write(
          {
            url: task ? "/tasks/" + task.id : url + "/tasks",
            method: task ? "PATCH" : "POST",
            version: task?.version,
            data: { ...data, description: data.description?.trim() || null },
          },
          done,
        );
      })}
    >
      {!task && (
        <Choice
          label={t("team")}
          value={team}
          disabled={
            !!scope.projectTeamApiPath && scope.activeSection !== "list"
          }
          options={project.teams.map((p) => ({
            label: p.name,
            value: p.teamId,
          }))}
          onChange={(v) => {
            setTeam(v);
            setValue("assigneeId", null);
            setValue("sprintId", null);
          }}
        />
      )}
      <label data-field-width="wide">
        {t("title")}
        <input autoFocus maxLength={255} {...register("title")} />
      </label>
      <label data-field-width="compact">
        {t("priority")}
        <Choice
          label={t("priority")}
          externalLabel
          options={priority.options.map((value) => ({
            value,
            label: t(value),
          }))}
          value={values.priority!}
          onChange={(v) => setValue("priority", priority.parse(v))}
        />
      </label>
      {errors.title && <p role="alert">{t("invalid")}</p>}
      <label>
        {t("description")}
        <textarea rows={5} {...register("description")} />
      </label>
      <label>
        {t("dueDate")}
        <input
          type="date"
          {...register("dueDate", { setValueAs: (v) => v || null })}
        />
      </label>
      {assign && (
        <Choice
          label={t("assignee")}
          value={values.assigneeId ?? "none"}
          options={[
            { label: t("unassigned"), value: "none" },
            ...(members.currentData ?? []).map((m) => ({
              value: m.id,
              label: m.displayName,
            })),
          ]}
          onChange={(v) => setValue("assigneeId", v === "none" ? null : v)}
        />
      )}
      {plan && (
        <Choice
          label={t("sprint")}
          value={values.sprintId ?? "none"}
          options={[
            { label: t("backlog"), value: "none" },
            ...(sprints.currentData ?? [])
              .filter((s) => s.state !== "COMPLETED")
              .map((s) => ({ value: s.id, label: s.name })),
          ]}
          onChange={(v) => setValue("sprintId", v === "none" ? null : v)}
        />
      )}
      <div className="toolbar">
        <button type="button" className="secondary" onClick={done}>
          {c("cancel")}
        </button>
        <button className="primary" disabled={isLoading || !team}>
          {c("save")}
        </button>
      </div>
    </form>
  );
}
