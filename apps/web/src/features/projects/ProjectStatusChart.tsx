import { useEffect, useRef } from "react";
import { init, use as registerCharts } from "echarts/core";
import { PieChart } from "echarts/charts";
import { SVGRenderer } from "echarts/renderers";
import { useTranslations } from "next-intl";
import type { TaskCard } from "@colen/shared";
import styles from "./projects.module.css";

registerCharts([PieChart, SVGRenderer]);

const statuses = ["DONE", "IN_REVIEW", "IN_PROGRESS", "TODO"] as const;
const statusToken = {
  DONE: "--color-status-done-text",
  IN_REVIEW: "--color-status-in-review-text",
  IN_PROGRESS: "--color-status-in-progress-text",
  TODO: "--color-status-todo-text",
} satisfies Record<TaskCard["status"], string>;

export function ProjectStatusChart({
  counts,
}: {
  counts: Record<TaskCard["status"], number>;
}) {
  const chartRef = useRef<HTMLDivElement>(null);
  const t = useTranslations("tasks");
  useEffect(() => {
    const element = chartRef.current;
    if (!element) return;
    const chart = init(element, undefined, { renderer: "svg" });
    const draw = () => {
      const colors = getComputedStyle(element);
      chart.setOption({
        animation: false,
        series: [
          {
            type: "pie",
            radius: ["58%", "94%"],
            silent: true,
            label: { show: false },
            showEmptyCircle: true,
            emptyCircleStyle: {
              color: colors.getPropertyValue("--color-border-subtle").trim(),
            },
            data: statuses
              .filter((status) => counts[status] > 0)
              .map((status) => ({
                value: counts[status],
                itemStyle: {
                  color: colors.getPropertyValue(statusToken[status]).trim(),
                },
              })),
          },
        ],
      });
    };
    draw();
    const resize = new ResizeObserver(() => chart.resize());
    const theme = new MutationObserver(draw);
    const media = matchMedia("(prefers-color-scheme: dark)");
    resize.observe(element);
    theme.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    media.addEventListener("change", draw);
    return () => {
      resize.disconnect();
      theme.disconnect();
      media.removeEventListener("change", draw);
      chart.dispose();
    };
  }, [counts]);

  return (
    <div className={styles.statusSummary} aria-label={t("status")} role="group">
      <div className={styles.statusChart} ref={chartRef} aria-hidden="true" />
      <ul className={styles.statusLegend}>
        {statuses.map((status) => (
          <li key={status}>
            <span
              aria-hidden="true"
              className={styles.statusDot}
              style={{ backgroundColor: `var(${statusToken[status]})` }}
            />
            <span>{t(status)}</span>
            <strong>{counts[status]}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}
