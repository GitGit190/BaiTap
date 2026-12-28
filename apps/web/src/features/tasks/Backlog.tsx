import { useTranslations } from "next-intl";
import type { ProjectScope } from "@/layouts/Workspace";
import { tasksApi } from "@/services/tasksApi";
import { QueryState } from "@/components/ui/QueryState";
import { Choice } from "@/components/ui/Controls";
import { useWrite } from "@/hooks/useWrite";
import { useDrawer } from "./TaskDrawer";
import { Status } from "./Status";
export function Backlog(scope: ProjectScope) {
  const { project, projectTeamApiPath } = scope;
  const t = useTranslations("tasks"),
    s = useTranslations("sprints"),
    c = useTranslations("common");
  const show = project.permissions.includes("VIEW_SPRINT");
  const { create, drawer, open } = useDrawer(scope);
  const { write, isLoading } = useWrite();
  const backlog = tasksApi.useBacklogQuery(projectTeamApiPath);
  const board = tasksApi.useBoardQuery(projectTeamApiPath, { skip: !show });
  if (backlog.error || !backlog.currentData)
    return (
      <>
        <div className="team-toolbar">{scope.teamSelector}</div>
        <QueryState query={backlog} />
      </>
    );
  if (show && (board.error || !board.currentData))
    return (
      <>
        <div className="team-toolbar">{scope.teamSelector}</div>
        <QueryState query={board} />
      </>
    );
  const plans = (board.currentData?.sprints ?? [])
    .filter((x) => x.state !== "COMPLETED")
    .sort(
      (a, b) =>
        Number(b.state === "ACTIVE") - Number(a.state === "ACTIVE") ||
        a.position - b.position,
    );
  const manage =
    show &&
    project.permissions.includes("MANAGE_SPRINT_TASKS") &&
    !project.archivedAt;

  const backlogList = plans.find(
  (plan) => plan?.name == null
  )
  return (
    <div className="stack">
      <div className="team-toolbar">
        {scope.teamSelector}
        {create}
      </div>
      {[backlogList?? null].map((plan) => {
        const rows = plan
          ? board.currentData!.tasks.filter((r) => r.sprintId === plan.id)
          : backlog.currentData!;
        return (
          <section key={plan?.id ?? "backlog"} className="panel rows">
            <div className="row">
              <h2>{plan?.name ?? t("backlog")}</h2>
              {plan && <span className="subtle">{t(plan.state)}</span>}
              <span className="subtle">{t("count", { n: rows.length })}</span>
              <h3 className="ms-auto">{s("addBacklogToSprint")}</h3>
            </div>
            {!rows.length && <p className="empty">{c("empty")}</p>}
            {rows.map((task) => (
              <div className="row" key={task.id}>
                <button
                  className="task-link flex-1 min-w-40"
                  onClick={() => open(task.id)}
                >
                  <code>{task.code}</code>
                  {task.title}
                </button>
                <Status task={task} />
                {manage && plans.length > 0 && (
                  <Choice
                    value=""
                    disabled={isLoading}
                    label=""
                    options={[
                      ...(plan ? [{ value: "none", label: s("remove") }] : []),
                      ...plans
                        .filter((p) => p.id !== plan?.id)
                        .map((p) => ({ value: p.id, label: p.name })),
                    ]}
                    onChange={(v) =>
                      write({
                        method: "PATCH",
                        url: "/tasks/" + task.id + "/sprint",
                        version: task.version,
                        data: { sprintId: v === "none" ? null : v },
                      })
                    }
                  />
                )}
              </div>
            ))}
          </section>
        );
      })}
      {drawer}
    </div>
  );
}
