import { useState, type ComponentProps } from "react";
import { useTranslations } from "next-intl";
import type { Sprint } from "@colen/shared";
import type { ProjectScope } from "@/layouts/Workspace";
import { tasksApi } from "@/services/tasksApi";
import { Editor } from "@/features/projects/Editor";
import { useWrite } from "@/hooks/useWrite";
import { QueryState } from "@/components/ui/QueryState";
import {
  ExclamationTriangleIcon,
  ArrowUpIcon,
  ArrowDownIcon,
  PlusIcon,
} from "@radix-ui/react-icons";
import { Progress, Reports } from "./Reports";
import { StartSprintButton } from "./StartSprintButton";
export function Planning(scope: ProjectScope) {
  const query = tasksApi.useSprintsQuery(scope.projectTeamApiPath, {
    refetchOnMountOrArgChange: true,
  });
  if (query.error || !query.currentData)
    return (
      <QueryState
        query={query}
        view={scope.activeSection === "reports" ? "reports" : "rows"}
      />
    );
  if (scope.activeSection === "reports")
    return <Reports scope={scope} sprints={query.currentData} />;
  return <Sprints scope={scope} sprints={query.currentData} />;
}
function Sprints({
  scope,
  sprints,
}: {
  scope: ProjectScope;
  sprints: Sprint[];
}) {
  const { admin, projectTeamApiPath, project } = scope;
  const t = useTranslations("sprints"),
    a = useTranslations("tasks"),
    c = useTranslations("common");
  const url = projectTeamApiPath + "/sprints";
  const [edit, setEdit] =
    useState<Omit<ComponentProps<typeof Editor>, "close">>();
  const { write, isLoading } = useWrite();
  const planned = sprints.filter((s) => s.state === "PLANNED");
  const active = sprints.find((s) => s.state === "ACTIVE");
  const summary = tasksApi.useReportQuery(url + "/" + active?.id, {
    skip: !active || !admin,
  });
  const manage = admin && !project.archivedAt;
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(new Date());
  function form(s?: Sprint) {
    setEdit({
      title: s ? c("edit") : t("create"),
      fields: [
        { name: "name", label: t("name"), value: s?.name },
        {
          name: "plannedStart",
          type: "date",
          label: t("startDate"),
          value: s?.plannedStart,
        },
        {
          name: "plannedEnd",
          type: "date",
          label: t("endDate"),
          value: s?.plannedEnd,
        },
      ],
      request: {
        url: s ? url + "/" + s.id : url,
        method: s ? "PATCH" : "POST",
        version: s?.version,
      },
    });
  }
  const progress = summary.currentData?.progress;
  return (
    <div className="stack">
      {manage && (
        <button className="primary self-end" onClick={() => form()}>
          <PlusIcon />
          {t("create")}
        </button>
      )}
      {!sprints.length && <p className="empty">{c("empty")}</p>}
      {[
        ...sprints.filter((s) => s.state === "ACTIVE"),
        ...planned,
        ...sprints.filter((s) => s.state === "COMPLETED"),
      ].map((s) => {
        const index = planned.indexOf(s),
          endpoint = url + "/" + s.id;
        const reorder = (position: number) =>
          write({
            url: endpoint,
            version: s.version,
            method: "PATCH",
            data: { position },
          });
        return (
          <article key={s.id} className="panel project-card">
            <div className="row">
              <h2>{s.name}</h2>
              <span
                className={
                  "status " +
                  (s.state === "ACTIVE"
                    ? "IN_PROGRESS"
                    : s.state === "COMPLETED"
                      ? "DONE"
                      : "TODO")
                }
              >
                {a(s.state)}
              </span>
              {s.state === "ACTIVE" && s.plannedEnd < today && (
                <span className="late">
                  <ExclamationTriangleIcon aria-hidden width={16} height={16} />
                  {a("overdue")}
                </span>
              )}
              <span className="subtle">
                {s.plannedStart} → {s.plannedEnd}
              </span>
            </div>
            {s.startedAt && project.permissions.includes("VIEW_REPORT") && (
              <Progress scope={scope} sprint={s} />
            )}
            {manage && s.state === "PLANNED" && (
              <div className="row">
                <button
                  className="icon-button"
                  aria-label={t("up")}
                  disabled={!index || isLoading}
                  onClick={() => reorder(index - 1)}
                >
                  <ArrowUpIcon />
                </button>
                <button
                  className="icon-button"
                  aria-label={t("down")}
                  disabled={index === planned.length - 1 || isLoading}
                  onClick={() => reorder(index + 1)}
                >
                  <ArrowDownIcon />
                </button>
                <button className="secondary" onClick={() => form(s)}>
                  {c("edit")}
                </button>
                <StartSprintButton
                  activeName={active?.name}
                  pending={isLoading}
                  onStart={() =>
                    write({
                      url: endpoint + "/start",
                      method: "POST",
                      version: s.version,
                    })
                  }
                />
              </div>
            )}
            {manage && s.state === "ACTIVE" && (
              <button
                className="secondary self-start"
                disabled={!progress || !!summary.error || summary.isFetching}
                onClick={() => {
                  if (progress)
                    setEdit({
                      title: t("complete"),
                      note: t("confirm", {
                        done: progress.done,
                        rest: progress.total - progress.done,
                      }),
                      fields: [],
                      request: {
                        url: endpoint + "/complete",
                        method: "POST",
                        version: s.version,
                      },
                    });
                }}
              >
                {t("complete")}
              </button>
            )}
          </article>
        );
      })}
      {edit && <Editor {...edit} close={() => setEdit(undefined)} />}
    </div>
  );
}
