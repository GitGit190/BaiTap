import { useCallback, useState, useSyncExternalStore } from "react";
import { useTranslations, useLocale } from "next-intl";
import { BarChartIcon } from "@radix-ui/react-icons";
import type { Sprint, Report } from "@colen/shared";
import type { ProjectScope } from "@/layouts/Workspace";
import { tasksApi } from "@/services/tasksApi";
import { QueryState } from "@/components/ui/QueryState";
import { EmptyState } from "@/components/ui/EmptyState";
import { Choice } from "@/components/ui/Controls";
import { useChart, type ChartColor } from "@/components/charts/useChart";
import { businessDate, daysBetween } from "@/lib/businessDate";
import {
  ProgressBar,
  SprintDates,
  SprintState,
  useSprintDeadline,
} from "./SprintMeta";

const useSprintReport = (scope: ProjectScope, sprint: Sprint) =>
  tasksApi.useReportQuery(scope.projectTeamApiPath + "/sprints/" + sprint.id, {
    refetchOnMountOrArgChange: true,
  });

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
  return (
    <div className="stack">
      <div className="team-toolbar">
        {scope.teamSelector}
        {sprint && (
          <Choice
            label={a("sprint")}
            value={sprint.id}
            options={options.map((s) => ({
              value: s.id,
              label: s.name + " · " + a(s.state),
            }))}
            onChange={select}
          />
        )}
      </div>
      {sprint ? (
        <SprintReport scope={scope} sprint={sprint} />
      ) : (
        <EmptyState icon={BarChartIcon}>{t("empty")}</EmptyState>
      )}
    </div>
  );
}

function SprintReport({
  scope,
  sprint,
}: {
  scope: ProjectScope;
  sprint: Sprint;
}) {
  const query = useSprintReport(scope, sprint);
  if (query.error || !query.currentData)
    return <QueryState query={query} view="reports" />;
  return (
    <>
      <Overview sprint={sprint} report={query.currentData} />
      <Daily report={query.currentData} />
    </>
  );
}

function Overview({ sprint, report }: { sprint: Sprint; report: Report }) {
  const t = useTranslations("sprints"),
    done = useTranslations("tasks")("DONE");
  const deadline = useSprintDeadline(sprint);
  const { progress } = report;
  const closed = report.state === "COMPLETED";
  const stats = [
    { label: t("total"), value: progress.total },
    { label: done, value: progress.done },
    {
      label: t(closed ? "returned" : "remaining"),
      value: progress.total - progress.done,
    },
    closed
      ? {
          label: t("ranFor"),
          value: t("duration", {
            n:
              daysBetween(
                businessDate(sprint.startedAt!),
                businessDate(report.asOf),
              ) + 1,
          }),
        }
      : {
          label: t("schedule"),
          value: deadline.label,
          danger: deadline.overdue,
        },
  ];
  return (
    <section className="panel report-overview">
      <div className="report-heading">
        <h2>{sprint.name}</h2>
        <SprintState state={sprint.state} />
        <SprintDates sprint={sprint} />
      </div>
      <dl className="report-stats">
        {stats.map(({ label, value, danger }) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd className={danger ? "text-danger" : undefined}>{value}</dd>
          </div>
        ))}
      </dl>
      <ProgressBar progress={progress} />
    </section>
  );
}

export function Progress({
  scope,
  sprint,
  showName = true,
}: {
  scope: ProjectScope;
  sprint: Sprint;
  showName?: boolean;
}) {
  const query = useSprintReport(scope, sprint);
  if (query.error || !query.currentData) return null;
  return (
    <ProgressBar
      name={showName ? sprint.name : undefined}
      progress={query.currentData.progress}
    />
  );
}

const wideQuery = "(width >= 1536px)";
function subscribeToWide(onChange: () => void) {
  const media = window.matchMedia(wideQuery);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}
/** Large screens have room for the data table beside the chart. */
const useWideScreen = () =>
  useSyncExternalStore(
    subscribeToWide,
    () => window.matchMedia(wideQuery).matches,
    () => false,
  );

function Daily({ report }: { report: Report }) {
  const locale = useLocale();
  const t = useTranslations("sprints"),
    done = useTranslations("tasks")("DONE");
  const wide = useWideScreen();
  const buildOption = useCallback(
    (color: ChartColor) => {
      const label = { color: color("text-muted") };
      return {
        textStyle: { fontFamily: "Inter, system-ui, sans-serif" },
        grid: { left: 36, top: 28, right: 24, bottom: 32 },
        tooltip: {
          trigger: "axis",
          renderMode: "richText",
          backgroundColor: color("surface-raised"),
          borderColor: color("border-subtle"),
          textStyle: { color: color("text-primary"), fontSize: 12 },
          axisPointer: { lineStyle: { color: color("border-control") } },
        },
        xAxis: {
          type: "category",
          boundaryGap: false,
          axisTick: { show: false },
          axisLine: { lineStyle: { color: color("border-subtle") } },
          axisLabel: { ...label, hideOverlap: true },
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
            lineStyle: { color: color("accent-strong"), width: 2 },
            itemStyle: {
              color: color("action-primary"),
              borderColor: color("accent-strong"),
              borderWidth: 2,
            },
            areaStyle: { color: color("action-primary"), opacity: 0.1 },
            data: report.daily.map((p, index) => ({
              value: p.done,
              label: {
                show: index === report.daily.length - 1,
                position: "top",
                color: color("text-primary"),
                fontWeight: 600,
              },
            })),
          },
        ],
      };
    },
    [report, locale, done],
  );
  const ref = useChart(buildOption);
  return (
    <section className="panel report-daily">
      <div className="report-chart">
        <div className="report-heading">
          <h2>{t("daily")}</h2>
          {report.state === "ACTIVE" && (
            <span className="subtle">
              {t("today", {
                time: new Date(report.asOf).toLocaleTimeString(locale, {
                  timeZone: report.timeZone,
                }),
              })}
            </span>
          )}
        </div>
        <div
          ref={ref}
          role="img"
          aria-label={t("daily")}
          style={{ height: "clamp(240px,40vh,420px)", minWidth: 0 }}
        />
      </div>
      <details className="report-data" open={wide}>
        <summary>{t("table")}</summary>
        <div
          className="report-table"
          tabIndex={0}
          role="region"
          aria-label={t("table")}
        >
          <table className="daily-table w-full table-fixed">
            <thead>
              <tr>
                <th scope="col">{t("date")}</th>
                <th scope="col">{done}</th>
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
        </div>
      </details>
    </section>
  );
}
