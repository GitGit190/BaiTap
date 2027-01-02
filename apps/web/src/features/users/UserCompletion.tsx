import { useCallback, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  completionPeriods,
  type CompletionPeriod,
  type UserCompletionReport,
} from "@colen/shared";
import { useChart, type ChartColor } from "@/components/charts/useChart";
import { Choice } from "@/components/ui/Controls";
import { QueryState } from "@/components/ui/QueryState";
import { userDetailApi } from "@/services/userDetailApi";

const civil = (date: string) => new Date(date + "T00:00:00Z");

export function UserCompletion({ userId }: { userId: string }) {
  const t = useTranslations("projects");
  const locale = useLocale();
  const [period, setPeriod] = useState<CompletionPeriod>("year");
  const [date, setDate] = useState<string>();
  const query = userDetailApi.useUserCompletionQuery({ userId, period, date });
  const report = query.currentData ?? query.data;
  const label =
    query.currentData && period === "year"
      ? civil(query.currentData.start).getUTCFullYear().toString()
      : query.currentData && period === "month"
        ? new Intl.DateTimeFormat(locale, {
            year: "numeric",
            month: "long",
            timeZone: "UTC",
          }).format(civil(query.currentData.start))
        : query.currentData
          ? new Intl.DateTimeFormat(locale, {
              dateStyle: "medium",
              timeZone: "UTC",
            }).formatRange(
              civil(query.currentData.start),
              civil(
                query.currentData.points.at(-1)?.date ??
                  query.currentData.start,
              ),
            )
          : "";

  return (
    <section className="panel stack p-4 sm:p-5">
      <h2>{t("userCompletions")}</h2>
      <p className="subtle">{t("completionDefinition")}</p>
      <div className="flex flex-wrap items-end gap-2">
        <Choice
          label={t("completionPeriod")}
          className="filter-choice"
          value={period}
          options={completionPeriods.map((value) => ({
            value,
            label: t(`period_${value}`),
          }))}
          onChange={(value) => {
            const selected = completionPeriods.find((item) => item === value);
            if (selected) setPeriod(selected);
          }}
        />
        <button
          className="secondary"
          disabled={!query.currentData}
          onClick={() => setDate(report?.previous)}
        >
          {t("previous")}
        </button>
        <button
          className="secondary"
          disabled={!query.currentData}
          onClick={() => setDate(report?.next)}
        >
          {t("next")}
        </button>
        {label && <strong className="self-center">{label}</strong>}
      </div>
      {!query.currentData || query.isError ? (
        <QueryState query={query} view="reports" />
      ) : (
        <>
          <CompletionLine report={query.currentData} period={period} />
          {!query.currentData.points.some(({ done }) => done > 0) && (
            <p className="subtle">{t("noCompletions")}</p>
          )}
        </>
      )}
    </section>
  );
}

function CompletionLine({
  report,
  period,
}: {
  report: UserCompletionReport;
  period: CompletionPeriod;
}) {
  const locale = useLocale();
  const label = useTranslations("projects")("userCompletions");
  const buildOption = useCallback(
    (color: ChartColor) => {
      const formatter = new Intl.DateTimeFormat(
        locale,
        period === "year"
          ? { month: "short", timeZone: "UTC" }
          : { day: "numeric", month: "short", timeZone: "UTC" },
      );
      const text = { color: color("text-muted") };
      return {
        grid: { left: 38, right: 20, top: 20, bottom: 36 },
        tooltip: { trigger: "axis", renderMode: "richText" },
        xAxis: {
          type: "category",
          axisLabel: { ...text, hideOverlap: true },
          data: report.points.map(({ date }) => formatter.format(civil(date))),
        },
        yAxis: {
          type: "value",
          min: 0,
          minInterval: 1,
          axisLabel: text,
          splitLine: { lineStyle: { color: color("border-subtle") } },
        },
        series: [
          {
            type: "line",
            name: label,
            data: report.points.map(({ done }) => done),
            itemStyle: { color: color("accent-strong") },
          },
        ],
      };
    },
    [label, locale, period, report],
  );
  const ref = useChart(buildOption);
  return (
    <div
      ref={ref}
      className="h-60 min-w-0 sm:h-72"
      role="img"
      aria-label={label}
    />
  );
}
