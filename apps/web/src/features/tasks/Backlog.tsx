import { useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import {
  CalendarIcon,
  LayersIcon,
  MagnifyingGlassIcon,
} from "@radix-ui/react-icons";
import type { Sprint, TaskCard } from "@colen/shared";
import type { ProjectScope } from "@/layouts/Workspace";
import { tasksApi } from "@/services/tasksApi";
import { QueryState } from "@/components/ui/QueryState";
import { EmptyState } from "@/components/ui/EmptyState";
import { SearchBox } from "@/components/ui/SearchBox";
import { Choice } from "@/components/ui/Controls";
import { businessDate } from "@/lib/businessDate";
import { normalizeSearchText } from "@/lib/searchText";
import { useWrite } from "@/hooks/useWrite";
import { TaskTypeIcon } from "../configuration/TaskTypeIcon";
import { ListAssignee } from "./ListAssignee";
import { Priority } from "./Priority";
import { StatusPill } from "./Status";
import { useDrawer } from "./TaskDrawer";
import "./backlog.css";

export function Backlog(scope: ProjectScope) {
  const { project, projectTeamApiPath } = scope;
  const t = useTranslations("tasks"),
    s = useTranslations("sprints");
  const canPlan =
    project.permissions.includes("VIEW_SPRINT") &&
    project.permissions.includes("MANAGE_SPRINT_TASKS") &&
    !project.archivedAt;
  const [search, setSearch] = useState("");
  const { create, drawer, open } = useDrawer(scope);
  const backlog = tasksApi.useBacklogQuery(projectTeamApiPath);
  const sprints = tasksApi.useSprintsQuery(projectTeamApiPath, {
    skip: !canPlan,
  });
  const failed = [backlog, ...(canPlan ? [sprints] : [])].find(
    (query) => query.error || !query.currentData,
  );
  if (failed || !backlog.currentData)
    return (
      <>
        <div className="team-toolbar">{scope.teamSelector}</div>
        <QueryState query={failed ?? backlog} />
      </>
    );

  const tasks = backlog.currentData;
  const term = normalizeSearchText(search.trim());
  const visible = tasks.filter((task) =>
    normalizeSearchText(task.code + " " + task.title).includes(term),
  );
  // The running sprint comes first, then planned ones in their set order.
  const plans = (sprints.currentData ?? [])
    .filter((sprint) => sprint.state !== "COMPLETED")
    .sort(
      (a, b) =>
        Number(b.state === "ACTIVE") - Number(a.state === "ACTIVE") ||
        a.position - b.position,
    );

  return (
    <div className="stack">
      <div className="team-toolbar">
        {scope.teamSelector}
        {create}
      </div>
      <section className="panel">
        <div className="backlog-header">
          <h2>{t("backlog")}</h2>
          <span className="backlog-count">
            {t("count", { n: tasks.length })}
          </span>
          {tasks.length > 0 && (
            <div className="backlog-search">
              <SearchBox
                label={t("find")}
                value={search}
                onChange={setSearch}
              />
            </div>
          )}
        </div>
        {visible.length ? (
          <ul className="backlog-list">
            {visible.map((task) => (
              <BacklogRow
                key={task.id}
                task={task}
                plans={plans}
                linkAssignee={scope.admin}
                onOpen={() => open(task.id)}
              />
            ))}
          </ul>
        ) : tasks.length ? (
          <EmptyState icon={MagnifyingGlassIcon}>{t("noMatch")}</EmptyState>
        ) : (
          <EmptyState icon={LayersIcon}>{s("backlogEmpty")}</EmptyState>
        )}
      </section>
      {drawer}
    </div>
  );
}

function BacklogRow({
  task,
  plans,
  linkAssignee,
  onOpen,
}: {
  task: TaskCard;
  plans: Sprint[];
  linkAssignee: boolean;
  onOpen: () => void;
}) {
  const t = useTranslations("tasks"),
    s = useTranslations("sprints");
  const format = useFormatter();
  const { write, isLoading } = useWrite();
  const overdue =
    !!task.dueDate && task.status !== "DONE" && task.dueDate < businessDate();
  return (
    <li className="backlog-row">
      <button className="task-link backlog-title" onClick={onOpen}>
        <span
          className="backlog-type"
          style={{ color: task.configurationType?.color }}
        >
          <TaskTypeIcon icon={task.configurationType?.icon} />
        </span>
        <code>{task.code}</code>
        <span>{task.title}</span>
      </button>
      <div className="backlog-facts">
        <StatusPill task={task} />
        <Priority value={task.priority} />
        <span
          className="backlog-due"
          data-overdue={overdue || undefined}
          title={overdue ? t("overdue") : t("dueDate")}
        >
          {task.dueDate && (
            <>
              <CalendarIcon aria-hidden />
              <span className="sr-only">
                {t(overdue ? "overdue" : "dueDate")}
              </span>
              <time dateTime={task.dueDate}>
                {format.dateTime(new Date(task.dueDate), {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                  timeZone: "UTC",
                })}
              </time>
            </>
          )}
        </span>
        <ListAssignee
          avatarSize={20}
          name={task.assignee?.displayName}
          profileId={linkAssignee ? task.assigneeId : undefined}
        />
      </div>
      {plans.length > 0 && (
        <Choice
          value=""
          externalLabel
          className="backlog-plan"
          disabled={isLoading}
          label={s("addBacklogToSprint") + " · " + task.code}
          placeholder={s("addBacklogToSprint")}
          options={plans.map((plan) => ({
            value: plan.id,
            label: plan.name + " · " + t(plan.state),
          }))}
          onChange={(sprintId) =>
            write({
              method: "PATCH",
              url: "/tasks/" + task.id + "/sprint",
              version: task.version,
              data: { sprintId },
            })
          }
        />
      )}
    </li>
  );
}
