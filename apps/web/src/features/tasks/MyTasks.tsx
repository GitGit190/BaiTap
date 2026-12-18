import { useState } from "react";
import { useTranslations } from "next-intl";
import { QueryState } from "@/components/ui/QueryState";
import type { Scope } from "@/layouts/Workspace";
import { tasksApi } from "@/services/tasksApi";
import { BoardGrid } from "./Board";
import { TaskDetail } from "./TaskDrawer";

export function MyTasks(scope: Scope) {
  const query = tasksApi.useMyTasksQuery();
  const t = useTranslations("common");
  const [selected, select] = useState("");
  if (!query.currentData || query.error)
    return <QueryState query={query} view="board" />;
  const rows = query.currentData;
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
      {!rows.length && <p className="empty">{t("empty")}</p>}
      <BoardGrid
        rows={rows}
        ticketProps={(task) => ({
          open: select,
          person: scope.profile.user,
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
            base: "/projects/" + project.id,
            teamBase: "/projects/" + project.id + "/teams/" + pair.teamId,
            page: "/projects/" + project.key,
          }}
        />
      )}
    </>
  );
}
