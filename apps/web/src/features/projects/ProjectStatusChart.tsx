import { useCallback } from "react";
import { useTranslations } from "next-intl";
import type { TaskCard } from "@colen/shared";
import { useChart, type ChartColor } from "@/components/charts/useChart";
import styles from "./projects.module.css";

const statuses = ["DONE", "IN_REVIEW", "IN_PROGRESS", "TODO"] as const;
const statusToken = {
  DONE: "status-done-text",
  IN_REVIEW: "status-in-review-text",
  IN_PROGRESS: "status-in-progress-text",
  TODO: "status-todo-text",
} satisfies Record<TaskCard["status"], string>;

export function ProjectStatusChart({
  counts,
}: {
  counts: Record<TaskCard["status"], number>;
}) {
  const t = useTranslations("tasks");
  const buildOption = useCallback(
    (color: ChartColor) => ({
      series: [
        {
          type: "pie",
          radius: ["58%", "94%"],
          silent: true,
          label: { show: false },
          showEmptyCircle: true,
          emptyCircleStyle: { color: color("border-subtle") },
          data: statuses
            .filter((status) => counts[status] > 0)
            .map((status) => ({
              value: counts[status],
              itemStyle: { color: color(statusToken[status]) },
            })),
        },
      ],
    }),
    [counts],
  );
  const chartRef = useChart(buildOption);

  return (
    <div className={styles.statusSummary} aria-label={t("status")} role="group">
      <div className={styles.statusChart} ref={chartRef} aria-hidden="true" />
      <ul className={styles.statusLegend}>
        {statuses.map((status) => (
          <li key={status}>
            <span
              aria-hidden="true"
              className={styles.statusDot}
              style={{ backgroundColor: `var(--color-${statusToken[status]})` }}
            />
            <span>{t(status)}</span>
            <strong>{counts[status]}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}
