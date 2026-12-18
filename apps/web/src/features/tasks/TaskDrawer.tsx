import { useState } from "react";
import { useTranslations, useLocale } from "next-intl";
import Markdown from "react-markdown";
import { PlusIcon, TrashIcon } from "@radix-ui/react-icons";
import type { Task, Permission } from "@colen/shared";
import type { ProjectScope } from "@/layouts/Workspace";
import { Choice } from "@/components/ui/Controls";
import { QueryState } from "@/components/ui/QueryState";
import { Modal } from "@/components/ui/Modal";
import { useWrite } from "@/hooks/useWrite";
import { useAppSelector } from "@/store/hooks";
import { tasksApi } from "@/services/tasksApi";
import { projectsApi } from "@/services/projectsApi";
import { TaskForm } from "./TaskForm";
import { Priority } from "./Priority";
import { Status } from "./Status";

export function useDrawer(scope: ProjectScope) {
  const [id, open] = useState("");
  const t = useTranslations("tasks");
  const close = () => open("");
  const create = scope.project.permissions.includes("CREATE_TASK") &&
    scope.project.teams.length > 0 &&
    !scope.project.archivedAt && (
      <button className="primary" onClick={() => open("new")}>
        <PlusIcon />
        {t("newTask")}
      </button>
    );
  const drawer =
    id === "new" ? (
      <Modal title={t("newTask")} close={close}>
        <TaskForm scope={scope} done={close} />
      </Modal>
    ) : id ? (
      <TaskDetail id={id} scope={scope} close={close} />
    ) : null;
  return { create, drawer, open };
}
export function TaskDetail({
  scope,
  id,
  close,
}: {
  scope: ProjectScope;
  id: string;
  close: () => void;
}) {
  const c = useTranslations("common"),
    t = useTranslations("tasks");
  const query = tasksApi.useTaskQuery(id, {
    refetchOnMountOrArgChange: true,
  });
  return (
    <Modal
      title={
        query.error ? t("title") : (query.currentData?.code ?? c("loading"))
      }
      drawer
      close={close}
    >
      {query.error || !query.currentData ? (
        <QueryState query={query} />
      ) : (
        <Content task={query.currentData} scope={scope} close={close} />
      )}
    </Modal>
  );
}
function Content({
  scope,
  task,
  close,
}: {
  scope: ProjectScope;
  task: Task;
  close: () => void;
}) {
  const t = useTranslations("tasks"),
    c = useTranslations("common"),
    locale = useLocale();
  const [editing, edit] = useState<Task>();
  const { write, isLoading } = useWrite();
  const { id, version, teamId, sprintId } = task;
  const team = scope.projectApiPath + "/teams/" + teamId,
    url = "/tasks/" + id;
  const can = (key: Permission) =>
    !scope.project.archivedAt && scope.project.permissions.includes(key);
  const members = projectsApi.useAssigneesQuery(team, {
    skip: !can("ASSIGN_TASK"),
  });
  const plans = tasksApi.useSprintsQuery(team, {
    skip: sprintId === undefined,
  });
  const sprint = plans.currentData?.find((s) => s.id === sprintId);
  const locked = !!sprintId && (!sprint || sprint.state === "COMPLETED");
  const comments = tasksApi.useCommentsQuery(id),
    history = tasksApi.useHistoryQuery(id);
  const pending = useAppSelector((s) => s.changes[id]);
  const date = (iso: string) =>
    new Date(iso).toLocaleString(locale, {
      timeZone: "Asia/Ho_Chi_Minh",
      dateStyle: "short",
      timeStyle: "short",
    });
  const targets = scope.project.teams.filter((p) => p.teamId !== teamId);
  if (editing && can("EDIT_TASK"))
    return (
      <TaskForm scope={scope} task={editing} done={() => edit(undefined)} />
    );
  return (
    <div className="stack detail">
      <div className="toolbar">
        <Status
          task={task}
          editable={can("CHANGE_STATUS") && !locked && !isLoading}
        />
        <span className="subtle">
          {pending
            ? t("saving")
            : scope.project.teams.find((p) => p.teamId === teamId)?.name}
        </span>
        {can("EDIT_TASK") && (
          <button
            className="secondary"
            disabled={!!pending}
            onClick={() => edit(task)}
          >
            {c("edit")}
          </button>
        )}
        {can("DELETE_TASK") && (
          <button
            aria-label={t("removeTask")}
            className="icon-button destructive"
            disabled={!!pending || isLoading}
            onClick={() => {
              if (confirm(t("confirmDelete")))
                void write({ url, version, method: "DELETE" }, close);
            }}
          >
            <TrashIcon />
          </button>
        )}
      </div>
      <h2>{task.title}</h2>
      {task.description && (
        <div className="markdown">
          <Markdown skipHtml disallowedElements={["img"]}>
            {task.description}
          </Markdown>
        </div>
      )}
      <dl className="facts">
        <dt>{t("assignee")}</dt>
        <dd>
          {can("ASSIGN_TASK") ? (
            <Choice
              label={t("assignee")}
              disabled={isLoading || !!pending}
              value={task.assigneeId ?? "none"}
              options={[
                { label: t("unassigned"), value: "none" },
                ...(members.currentData ?? []).map((p) => ({
                  label: p.displayName,
                  value: p.id,
                })),
              ]}
              onChange={(v) =>
                write({
                  url: url + "/assignee",
                  version,
                  method: "PATCH",
                  data: { assigneeId: v === "none" ? null : v },
                })
              }
            />
          ) : (
            (task.assignee?.displayName ?? t("unassigned"))
          )}
        </dd>
        <dt>{t("priority")}</dt>
        <dd>
          <Priority value={task.priority} />
        </dd>
        <dt>{t("dueDate")}</dt>
        <dd>{task.dueDate ?? "—"}</dd>
        {sprintId !== undefined && (
          <>
            <dt>{t("sprint")}</dt>
            <dd>
              {can("MANAGE_SPRINT_TASKS") && !locked ? (
                <Choice
                  label={t("sprint")}
                  value={sprintId ?? "none"}
                  disabled={!!pending || isLoading}
                  options={[
                    { label: t("backlog"), value: "none" },
                    ...(plans.currentData ?? [])
                      .filter((s) => s.state !== "COMPLETED")
                      .map((s) => ({ value: s.id, label: s.name })),
                  ]}
                  onChange={(v) =>
                    write({
                      url: url + "/sprint",
                      method: "PATCH",
                      version,
                      data: { sprintId: v === "none" ? null : v },
                    })
                  }
                />
              ) : sprintId ? (
                (sprint?.name ?? "…")
              ) : (
                t("backlog")
              )}
            </dd>
          </>
        )}
        <dt>{t("reporter")}</dt>
        <dd>
          {task.reporter.displayName} · {date(task.createdAt)}
        </dd>
      </dl>
      {can("MOVE_TASK") &&
        !locked &&
        targets.length > 0 &&
        (!sprintId || can("MANAGE_SPRINT_TASKS")) && (
          <Choice
            label={t("move")}
            value=""
            disabled={isLoading || !!pending}
            options={targets.map((p) => ({ value: p.teamId, label: p.name }))}
            onChange={(targetTeamId) => {
              if (confirm(t("confirmMove")))
                void write(
                  {
                    url: url + "/move",
                    version,
                    method: "POST",
                    data: { targetTeamId },
                  },
                  close,
                );
            }}
          />
        )}
      <h3>{t("comments")}</h3>
      {comments.error || !comments.currentData ? (
        <QueryState query={comments} />
      ) : (
        comments.currentData.map((m) => (
          <article key={m.id}>
            <div className="toolbar">
              <strong>{m.author.displayName}</strong>
              <span className="subtle">{date(m.createdAt)}</span>
              {can("DELETE_OTHER_COMMENT") && (
                <button
                  className="icon-button destructive"
                  aria-label={t("removeComment")}
                  onClick={() => {
                    if (confirm(c("confirm")))
                      void write({
                        url: url + "/comments/" + m.id,
                        method: "DELETE",
                      });
                  }}
                >
                  <TrashIcon />
                </button>
              )}
            </div>
            <p className="whitespace-pre-wrap">{m.body}</p>
          </article>
        ))
      )}
      {can("ADD_COMMENT") && (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget,
              body = String(new FormData(form).get("body")).trim();
            if (body)
              void write(
                { url: url + "/comments", method: "POST", data: { body } },
                () => form.reset(),
              );
          }}
        >
          <textarea name="body" aria-label={t("comments")} required />
          <button className="primary self-end" disabled={isLoading}>
            {t("add")}
          </button>
        </form>
      )}
      <h3>{t("history")}</h3>
      {history.error || !history.currentData ? (
        <QueryState query={history} />
      ) : (
        history.currentData.map((m, i) => (
          <div className="toolbar" key={i}>
            {m.actor.displayName}
            <span className="subtle">{date(m.at)}</span>
            {m.from && t(m.from) + " → "}
            {t(m.to)}
          </div>
        ))
      )}
    </div>
  );
}
