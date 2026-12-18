import { useMemo } from "react";
import { useFormatter, useTranslations } from "next-intl";
import type { TaskCard } from "@colen/shared";
import { Priority } from "@/features/tasks/Priority";
import { QueryState } from "@/components/ui/QueryState";
import { tasksApi } from "@/services/tasksApi";
import { ProjectStatusChart } from "./ProjectStatusChart";
import styles from "./projects.module.css";

export function ProjectTaskOverview({ tasks }: { tasks: TaskCard[] }) {
  const counts = useMemo(() => {
    const totals = { TODO: 0, IN_PROGRESS: 0, IN_REVIEW: 0, DONE: 0 };
    for (const task of tasks) totals[task.status]++;
    return totals;
  }, [tasks]);
  const inProgress = tasks.filter((task) => task.status === "IN_PROGRESS");
  return <TaskOverview counts={counts} inProgress={inProgress} />;
}

export function AdminProjectTaskOverview({ projectId }: { projectId: string }) {
  const query = tasksApi.useProjectOverviewQuery(projectId, {
    refetchOnMountOrArgChange: true,
  });
  if (!query.currentData || query.isError) return <QueryState query={query} />;
  return <TaskOverview {...query.currentData} wholeProject />;
}

function TaskOverview({
  counts,
  inProgress,
  wholeProject = false,
}: {
  counts: Record<TaskCard["status"], number>;
  inProgress: TaskCard[];
  wholeProject?: boolean;
}) {
  const t = useTranslations("projects");
  const taskLabel = useTranslations("tasks");
  const format = useFormatter();
  const sorted = [...inProgress].sort((a, b) =>
    (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999"),
  );
  return (
    <section className={styles.overview}>
      <h3 className="subtle">
        {t(wholeProject ? "projectTaskOverview" : "myTaskOverview")}
      </h3>
      <div className={styles.overviewContent}>
        <div className={styles.inProgressPanel}>
          <h4 className={styles.inProgressHeading}>
            {taskLabel("IN_PROGRESS")}
            <span className={styles.countBadge}>{counts.IN_PROGRESS}</span>
          </h4>
          {inProgress.length ? (
            <div
              className={styles.taskViewport}
              tabIndex={0}
              role="region"
              aria-label={taskLabel("IN_PROGRESS")}
            >
              <table className={`${styles.taskPreview} table-fixed`}>
                <thead>
                  <tr>
                    <th scope="col">{taskLabel("title")}</th>
                    <th scope="col" className="w-24 lg:w-28">
                      {taskLabel("priority")}
                    </th>
                    <th scope="col" className="w-24 lg:w-28">
                      {t("taskDue")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {sorted.map((task) => (
                    <tr key={task.id}>
                      <td>{task.title}</td>
                      <td>
                        <Priority value={task.priority} />
                      </td>
                      <td>
                        {task.dueDate ? (
                          <time dateTime={task.dueDate}>
                            {format.dateTime(new Date(task.dueDate), {
                              day: "numeric",
                              month: "numeric",
                              year: "numeric",
                              timeZone: "UTC",
                            })}
                          </time>
                        ) : (
                          "—"
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="subtle">
              {t(
                wholeProject
                  ? "noProjectTasksInProgress"
                  : "noMyTasksInProgress",
              )}
            </p>
          )}
        </div>
        <ProjectStatusChart counts={counts} />
      </div>
    </section>
  );
}
