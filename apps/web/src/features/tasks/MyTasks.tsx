import { useState } from "react";
import { useTranslations } from "next-intl";
import { Choice } from "@/components/ui/Controls";
import { QueryState } from "@/components/ui/QueryState";
import type { Scope } from "@/layouts/Workspace";
import { tasksApi } from "@/services/tasksApi";
import { BoardGrid } from "./Board";
import { TaskDetail } from "./TaskDrawer";

export function MyTasks(scope: Scope) {
  const query = tasksApi.useMyTasksQuery();
  const common = useTranslations("common");
  const projectsText = useTranslations("projects");
  const t = useTranslations("tasks");
  const [selected, select] = useState("");
  const [projectFilter, setProjectFilter] = useState("all");
  const [teamFilter, setTeamFilter] = useState("all");
  const tasks = query.currentData;
  if (!tasks || query.error)
    return <QueryState query={query} view="board" />;
  const projects = scope.profile.projects.filter((project) =>
    project.permissions.includes("VIEW_TASK"),
  );
  const filteredProject = projects.find(
    (project) => project.id === projectFilter,
  );
  const teams = new Map(
    (filteredProject ? [filteredProject] : projects).flatMap((project) =>
      project.teams.map((team) => [team.teamId, team.name] as const),
    ),
  );
  const pairIds = new Set(filteredProject?.teams.map((pair) => pair.id));
  const rows = tasks.filter(
    (task) =>
      (!filteredProject || pairIds.has(task.projectTeamId)) &&
      (teamFilter === "all" || task.teamId === teamFilter),
  );
  const editable = new Set(
    rows.filter((task) => task.canChangeStatus).map((task) => task.id),
  );
  const current = rows.find((task) => task.id === selected);
  const project =
    current &&
    scope.profile.projects.find((project) =>
      project.teams.some((pair) => pair.id === current.projectTeamId),
    );
  const pair = project?.teams.find(
    (pair) => pair.id === current?.projectTeamId,
  );
  return (
    <>
      <div className="toolbar filters">
        <Choice
          label={projectsText("project")}
          value={projectFilter}
          options={[
            { value: "all", label: t("all") },
            ...projects.map(({ id, name }) => ({ value: id, label: name })),
          ]}
          onChange={(value) => {
            setProjectFilter(value);
            const next = projects.find((project) => project.id === value);
            if (next && !next.teams.some((team) => team.teamId === teamFilter))
              setTeamFilter("all");
          }}
        />
        <Choice
          label={t("team")}
          value={teamFilter}
          options={[
            { value: "all", label: t("all") },
            ...Array.from(teams, ([value, label]) => ({ value, label })),
          ]}
          onChange={setTeamFilter}
        />
      </div>
      {!rows.length && (
        <p className="empty">
          {projectFilter !== "all" || teamFilter !== "all"
            ? t("noMatch")
            : common("empty")}
        </p>
      )}
      <BoardGrid
        rows={rows}
        ticketProps={(task) => ({
          open: select,
          person: task.assignee ?? undefined,
          assignment: { teamName: teams.get(task.teamId) },
          editable: editable.has(task.id),
        })}
      />
      {project && pair && (
        <TaskDetail
          id={selected}
          close={() => select("")}
          scope={{
            ...scope,
            project,
            pair,
            projectApiPath: "/projects/" + project.id,
            projectTeamApiPath:
              "/projects/" + project.id + "/teams/" + pair.teamId,
          }}
        />
      )}
    </>
  );
}
