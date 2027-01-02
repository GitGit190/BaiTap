import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ChevronLeftIcon, ChevronRightIcon } from "@radix-ui/react-icons";
import { QueryState } from "@/components/ui/QueryState";
import { Check } from "@/components/ui/Controls";
import { Modal } from "@/components/ui/Modal";
import { PlusIcon } from "@radix-ui/react-icons";
import { useWrite } from "@/hooks/useWrite";
import { Priority } from "@/features/tasks/Priority";
import { ListAssignee } from "@/features/tasks/ListAssignee";
import { useDrawer } from "@/features/tasks/TaskDrawer";
import type { ProjectScope } from "@/layouts/Workspace";
import { tasksApi } from "@/services/tasksApi";
import { SprintState, SprintTeam } from "./SprintMeta";
import "./sprints.css";

export function SprintDetail(
  scope: ProjectScope & { sprintId: string; embedded?: boolean },
) {
  const t = useTranslations("tasks");
  const s = useTranslations("sprints");
  const p = useTranslations("projects");
  const c = useTranslations("common");
  const [page, setPage] = useState(1);
  const [adding, setAdding] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [search, setSearch] = useState("");
  const url = scope.projectTeamApiPath + "/sprints/" + scope.sprintId;
  const query = tasksApi.useSprintTasksQuery({ url, page });
  const board = tasksApi.useBoardQuery(scope.projectTeamApiPath);
  const { write, isLoading } = useWrite();
  const candidates = (board.currentData?.tasks ?? []).filter(
    (task) => !task.sprintId,
  );
  const term = search.trim().toLowerCase();
  const visibleCandidates = candidates.filter(
    (task) =>
      task.code.toLowerCase().includes(term) ||
      task.title.toLowerCase().includes(term),
  );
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
          const editable =
            sprint.state === "PLANNED" &&
            scope.project.permissions.includes("MANAGE_SPRINT_TASKS") &&
            !scope.project.archivedAt;
          return (
            <>
              <div className="row">
                {(editable || !scope.embedded) && (
                  <SprintField
                    label={s("name")}
                    value={sprint.name}
                    type="text"
                    disabled={!editable}
                    onSave={(value) =>
                      write({
                        url: scope.projectTeamApiPath + "/sprints/" + sprint.id,
                        method: "PATCH",
                        version: sprint.version,
                        data: { name: value },
                      })
                    }
                  />
                )}
                {scope.pair && <SprintTeam pair={scope.pair} />}
                <SprintState state={sprint.state} />
                <SprintField
                  label={s("startDate")}
                  value={sprint.plannedStart}
                  type="date"
                  disabled={!editable}
                  onSave={(value) =>
                    write({
                      url: scope.projectTeamApiPath + "/sprints/" + sprint.id,
                      method: "PATCH",
                      version: sprint.version,
                      data: { plannedStart: value },
                    })
                  }
                />
                <span aria-hidden>→</span>
                <SprintField
                  label={s("endDate")}
                  value={sprint.plannedEnd}
                  type="date"
                  disabled={!editable}
                  onSave={(value) =>
                    write({
                      url: scope.projectTeamApiPath + "/sprints/" + sprint.id,
                      method: "PATCH",
                      version: sprint.version,
                      data: { plannedEnd: value },
                    })
                  }
                />
              </div>
              {historical && <p className="subtle">{s("snapshotTasks")}</p>}
              {editable && (
                <button
                  type="button"
                  className="primary self-start"
                  onClick={() => setAdding(true)}
                >
                  <PlusIcon aria-hidden />
                  {s("addTasks")}
                </button>
              )}
              {items.length ? (
                <div className="panel table-wrap">
                  <table className="task-table sprint-task-table">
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
                              {"configurationStatus" in task && task.configurationStatus ? task.configurationStatus.name : t(task.status)}
                            </span>
                          </td>
                          {"title" in task && (
                            <>
                              <td data-label={t("assignee")}>
                                <ListAssignee
                                  avatarSize={17}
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
      {adding && (
        <Modal title={s("addTasks")} close={() => setAdding(false)}>
          <form
            className="stack"
            onSubmit={async (event) => {
              event.preventDefault();
              for (const task of candidates.filter((item) =>
                selected.has(item.id),
              )) {
                const saved = await write({
                  url: "/tasks/" + task.id + "/sprint",
                  method: "PATCH",
                  version: task.version,
                  data: { sprintId: scope.sprintId },
                });
                if (!saved) return;
              }
              setAdding(false);
              setSelected(new Set());
            }}
          >
            <input
              type="search"
              aria-label={t("search")}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            {!board.currentData ? (
              <QueryState query={board} />
            ) : visibleCandidates.length ? (
              <ul className="max-h-[40dvh] overflow-y-auto">
                {visibleCandidates.map((task) => (
                  <li key={task.id}>
                    <Check
                      label={task.code + " · " + task.title}
                      checked={selected.has(task.id)}
                      disabled={isLoading}
                      onChange={(checked) =>
                        setSelected((current) => {
                          const next = new Set(current);
                          if (checked) next.add(task.id);
                          else next.delete(task.id);
                          return next;
                        })
                      }
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="empty">{s("noTasksToAdd")}</p>
            )}
            <div className="row justify-end">
              <button
                type="submit"
                className="primary"
                disabled={!selected.size || isLoading}
              >
                {s("addSelectedTasks", { count: selected.size })}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

function SprintField({
  label,
  value,
  type,
  disabled,
  onSave,
}: {
  label: string;
  value: string;
  type: "date" | "text";
  disabled: boolean;
  onSave: (value: string) => Promise<boolean>;
}) {
  const [editing, setEditing] = useState(false);
  return editing ? (
    <input
      autoFocus
      aria-label={label}
      type={type}
      defaultValue={value}
      onBlur={async (event) => {
        if (await onSave(event.currentTarget.value)) setEditing(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
      }}
    />
  ) : (
    <button
      type="button"
      className="task-link"
      disabled={disabled}
      aria-label={label + " " + value}
      onClick={() => setEditing(true)}
    >
      {value}
    </button>
  );
}
