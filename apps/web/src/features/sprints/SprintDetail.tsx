import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ChevronLeftIcon, ChevronRightIcon } from "@radix-ui/react-icons";
import { QueryState } from "@/components/ui/QueryState";
import { Priority } from "@/features/tasks/Priority";
import { ListAssignee } from "@/features/tasks/ListAssignee";
import { useDrawer } from "@/features/tasks/TaskDrawer";
import type { ProjectScope } from "@/layouts/Workspace";
import { tasksApi } from "@/services/tasksApi";

export function SprintDetail(
  scope: ProjectScope & { sprintId: string; embedded?: boolean },
) {
  const t = useTranslations("tasks");
  const s = useTranslations("sprints");
  const p = useTranslations("projects");
  const c = useTranslations("common");
  const [page, setPage] = useState(1);
  const url = scope.projectTeamApiPath + "/sprints/" + scope.sprintId;
  const query = tasksApi.useSprintTasksQuery({ url, page });
  const { open, drawer } = useDrawer(scope);
  const base = "/projects/" + scope.project.key;
  const back = scope.admin
    ? base + "/sprints"
    : base + "/teams/" + scope.pair?.teamId + "/sprints";
  return (
    <div className="stack">
      {!scope.embedded && (
        <Link className="secondary self-start" href={back}>
          <ChevronLeftIcon />
          {p("sprints")}
        </Link>
      )}
      {query.error || !query.currentData ? (
        <QueryState query={query} />
      ) : (
        (() => {
          const { sprint, items, meta } = query.currentData;
          const historical = sprint.state === "COMPLETED";
          return (
            <>
              <div className="row">
                {!scope.embedded && <h2>{sprint.name}</h2>}
                <span className="rounded-full bg-(--surface-hover) px-3 py-1">
                  {scope.pair?.name}
                </span>
                <span className="subtle">
                  {t(sprint.state)} · {sprint.plannedStart} →{" "}
                  {sprint.plannedEnd}
                </span>
              </div>
              {historical && <p className="subtle">{s("snapshotTasks")}</p>}
              {items.length ? (
                <div className="panel table-wrap">
                  <table className="task-table">
                    <thead>
                      <tr>
                        <th scope="col">
                          {historical ? s("taskCode") : t("title")}
                        </th>
                        <th scope="col">{t("status")}</th>
                        {!historical && (
                          <>
                            <th scope="col">{t("assignee")}</th>
                            <th scope="col">{t("priority")}</th>
                            <th scope="col">{t("dueDate")}</th>
                          </>
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((task) => (
                        <tr key={task.id}>
                          <td
                            data-label={historical ? s("taskCode") : t("title")}
                          >
                            {"title" in task ? (
                              <button
                                className="task-link"
                                onClick={() => open(task.id)}
                              >
                                <code>{task.code}</code>
                                {task.title}
                              </button>
                            ) : (
                              <code>{task.code}</code>
                            )}
                          </td>
                          <td data-label={t("status")}>
                            <span
                              className={`status rounded-full! ${task.status}`}
                            >
                              {t(task.status)}
                            </span>
                          </td>
                          {"title" in task && (
                            <>
                              <td data-label={t("assignee")}>
                                <ListAssignee
                                  name={task.assigneeName ?? undefined}
                                  profileId={
                                    scope.admin ? task.assigneeId : undefined
                                  }
                                />
                              </td>
                              <td data-label={t("priority")}>
                                <Priority value={task.priority} />
                              </td>
                              <td data-label={t("dueDate")}>
                                {task.dueDate ?? "—"}
                              </td>
                            </>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="empty">{c("empty")}</p>
              )}
              <div className="row justify-between">
                <span className="subtle">
                  {s("taskPage", {
                    page,
                    pages: Math.max(1, meta.totalPages),
                    total: meta.total,
                  })}
                </span>
                <div className="row">
                  <button
                    className="icon-button"
                    aria-label={s("previousPage")}
                    disabled={page === 1}
                    onClick={() => setPage(page - 1)}
                  >
                    <ChevronLeftIcon />
                  </button>
                  <button
                    className="icon-button"
                    aria-label={s("nextPage")}
                    disabled={page >= meta.totalPages}
                    onClick={() => setPage(page + 1)}
                  >
                    <ChevronRightIcon />
                  </button>
                </div>
              </div>
            </>
          );
        })()
      )}
      {drawer}
    </div>
  );
}
