import { useState, useEffect, useRef } from "react";
import { useTranslations, useLocale } from "next-intl";
import type { Sprint, Report } from "@colen/shared";
import type { ProjectScope } from "@/layouts/Workspace";
import { tasksApi } from "@/services/tasksApi";
import { QueryState } from "@/components/ui/QueryState";
import { Choice } from "@/components/ui/Controls";
import { init, use as registerCharts } from "echarts/core";
import { SVGRenderer } from "echarts/renderers";
import { LineChart } from "echarts/charts";
import { GridComponent, TooltipComponent } from "echarts/components";
import "./sprints.css";
registerCharts([LineChart, GridComponent, TooltipComponent, SVGRenderer]);
export function Reports({
  scope,
  sprints,
}: {
  scope: ProjectScope;
  sprints: Sprint[];
}) {
  const [chosen, select] = useState("");
  const t = useTranslations("sprints"),
    a = useTranslations("tasks");
  const options = sprints
    .filter((s) => s.startedAt)
    .sort((x, y) => y.startedAt!.localeCompare(x.startedAt!));
  const sprint =
    options.find((s) => s.id === chosen) ??
    options.find((s) => s.state === "ACTIVE") ??
    options[0];
  if (!sprint) return <p className="empty">{t("empty")}</p>;
  return (
    <div className="panel stack p-5">
      <div className="toolbar">
        <Choice
          label={a("sprint")}
          value={sprint.id}
          options={options.map((s) => ({
            value: s.id,
            label: s.name + " · " + a(s.state),
          }))}
          onChange={select}
        />
      </div>
      <Progress scope={scope} sprint={sprint} chart />
    </div>
  );
}
export function Progress({
  scope,
  sprint,
  chart = false,
}: {
  scope: ProjectScope;
  sprint: Sprint;
  chart?: boolean;
}) {
  const query = tasksApi.useReportQuery(
    scope.projectTeamApiPath + "/sprints/" + sprint.id,
    { refetchOnMountOrArgChange: true },
  );
  const t = useTranslations("sprints");
  if (query.error || !query.currentData)
    return chart ? <QueryState query={query} view="reports" /> : null;
  const {
    progress: { done, total, percent },
  } = query.currentData;
  return (
    <>
      <div className="sprint-progress">
        <span>{sprint.name}</span>
        <progress max={100} value={percent} aria-label={t("progress")} />
        <strong>
          {done}/{total} · {percent}%
        </strong>
      </div>
      {chart && <Daily report={query.currentData} />}
    </>
  );
}
function Daily({ report }: { report: Report }) {
  const ref = useRef<HTMLDivElement>(null),
    locale = useLocale();
  const t = useTranslations("sprints"),
    done = useTranslations("tasks")("DONE");
  useEffect(() => {
    const el = ref.current!;
    const chart = init(el, undefined, { renderer: "svg" });
    function draw() {
      const color = (key: string) =>
        getComputedStyle(el)
          .getPropertyValue("--color-" + key)
          .trim();
      const label = { color: color("text-muted") };
      chart.setOption(
        {
          animation: false,
          grid: { left: 36, top: 20, right: 32, bottom: 36 },
          tooltip: { trigger: "axis", renderMode: "richText" },
          xAxis: {
            type: "category",
            axisLabel: label,
            data: report.daily.map((p) =>
              new Date(p.date).toLocaleDateString(locale, {
                day: "numeric",
                month: "short",
                timeZone: "UTC",
              }),
            ),
          },
          yAxis: {
            type: "value",
            min: 0,
            minInterval: 1,
            axisLabel: label,
            splitLine: { lineStyle: { color: color("border-subtle") } },
          },
          series: [
            {
              name: done,
              type: "line",
              symbolSize: 8,
              symbol: "circle",
              lineStyle: { color: color("accent-strong") },
              itemStyle: {
                color: color("action-primary"),
                borderColor: color("accent-strong"),
                borderWidth: 2,
              },
              areaStyle: { color: color("action-primary"), opacity: 0.12 },
              data: report.daily.map((p) => p.done),
            },
          ],
        },
        true,
      );
    }
    draw();
    const resize = new ResizeObserver(() => chart.resize()),
      theme = new MutationObserver(draw),
      media = matchMedia("(prefers-color-scheme: dark)");
    resize.observe(el);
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
  }, [report, locale, done]);
  return (
    <>
      <h2>{t("daily")}</h2>
      <div
        ref={ref}
        role="img"
        aria-label={t("daily")}
        style={{ height: "clamp(240px,42vh,480px)", minWidth: 0 }}
      />
      {report.state === "ACTIVE" && (
        <p className="subtle">
          {t("today", {
            time: new Date(report.asOf).toLocaleTimeString(locale, {
              timeZone: report.timeZone,
            }),
          })}
        </p>
      )}
      <details>
        <summary>{t("table")}</summary>
        <table className="daily-table w-full table-fixed">
          <thead>
            <tr>
              <th scope="col">{t("date")}</th>
              <th scope="col" className="w-28 md:w-40 lg:w-48">
                {done}
              </th>
            </tr>
          </thead>
          <tbody>
            {report.daily.map((p) => (
              <tr key={p.date}>
                <td>{p.date}</td>
                <td>{p.done}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </>
  );
}
