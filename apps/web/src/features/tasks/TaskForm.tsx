import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { priority, taskFields } from "@colen/shared";
import { Choice } from "@/components/ui/Controls";
import { RichTextEditor } from "@/components/ui/rich-text/RichTextEditor";
import type { ProjectScope } from "@/layouts/Workspace";
import { projectsApi } from "@/services/projectsApi";
import { tasksApi } from "@/services/tasksApi";
import { useWrite } from "@/hooks/useWrite";
import { configurationApi } from "@/services/configurationApi";
import { QueryState } from "@/components/ui/QueryState";
import { ConfiguredTaskForm } from "../configuration/ConfiguredTaskForm";
export function TaskForm({
  scope,
  done,
}: {
  scope: ProjectScope;
  done: () => void;
}) {
  const query = configurationApi.useConfigurationQuery(scope.projectApiPath);
  if (query.error || !query.currentData) return <QueryState query={query} />;
  return query.currentData.config
    ? <ConfiguredTaskForm scope={scope} done={done} config={query.currentData.config} />
    : <LegacyTaskForm scope={scope} done={done} />;
}

function LegacyTaskForm({
  scope,
  done,
}: {
  scope: ProjectScope;
  done: () => void;
}) {
  const t = useTranslations("tasks"),
    c = useTranslations("common");
  const { projectApiPath, pair, project } = scope;
  const [team, setTeam] = useState(pair?.teamId ?? project.teams[0]?.teamId);
  const url = projectApiPath + "/teams/" + team;
  const assign = project.permissions.includes("ASSIGN_TASK");
  const plan =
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
      title: "",
      description: "",
      dueDate: null,
      priority: "MEDIUM",
    },
  });
  const values = useWatch({ control });
  return (
    <form
      className="stack edit-form-grid"
      onSubmit={handleSubmit(async (data) => {
        await write(
          {
            url: url + "/tasks",
            method: "POST",
            data: { ...data, description: data.description?.trim() || null },
          },
          done,
        );
      })}
    >
      <Choice
        label={t("team")}
        value={team}
        disabled={!!scope.projectTeamApiPath && scope.activeSection !== "list"}
        options={project.teams.map((p) => ({
          label: p.name,
          value: p.teamId,
          avatarId: p.avatarId,
        }))}
        onChange={(v) => {
          setTeam(v);
          setValue("assigneeId", null);
          setValue("sprintId", null);
        }}
      />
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
      <div className="stack gap-1!">
        <span>{t("description")}</span>
        <RichTextEditor
          label={t("description")}
          value=""
          onChange={(value) => setValue("description", value)}
        />
      </div>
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
