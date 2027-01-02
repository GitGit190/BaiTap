import { useFormatter, useTranslations } from "next-intl";
import { CalendarIcon, ExclamationTriangleIcon } from "@radix-ui/react-icons";
import type { ProjectTeam, Report, Sprint } from "@colen/shared";
import { SystemAvatar } from "@/components/shared/SystemAvatar";
import { businessDate, daysBetween } from "@/lib/businessDate";
import "./sprints.css";

const stateStyle = {
  PLANNED: "TODO",
  ACTIVE: "IN_PROGRESS",
  COMPLETED: "DONE",
} satisfies Record<Sprint["state"], string>;

export function SprintState({ state }: { state: Sprint["state"] }) {
  const t = useTranslations("tasks");
  return (
    <span className={`status rounded-full! ${stateStyle[state]}`}>
      {t(state)}
    </span>
  );
}

export function SprintTeam({ pair }: { pair: ProjectTeam }) {
  return (
    <span className="sprint-team">
      <SystemAvatar avatarId={pair.avatarId} size={16} />
      <span>{pair.name}</span>
    </span>
  );
}

export function SprintDates({ sprint }: { sprint: Sprint }) {
  const format = useFormatter();
  return (
    <span className="sprint-dates">
      <CalendarIcon aria-hidden />
      {format.dateTimeRange(
        new Date(sprint.plannedStart),
        new Date(sprint.plannedEnd),
        { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" },
      )}
    </span>
  );
}

export function useSprintDeadline(sprint: Sprint) {
  const t = useTranslations("sprints");
  const days = daysBetween(businessDate(), sprint.plannedEnd);
  const label =
    days < 0
      ? t("daysOverdue", { n: -days })
      : days
        ? t("daysLeft", { n: days })
        : t("endsToday");
  return { overdue: days < 0, label };
}

/** How an active sprint stands against its planned end date. */
export function SprintDeadline({ sprint }: { sprint: Sprint }) {
  const { overdue, label } = useSprintDeadline(sprint);
  return overdue ? (
    <span className="sprint-overdue">
      <ExclamationTriangleIcon aria-hidden width={14} height={14} />
      {label}
    </span>
  ) : (
    <span className="subtle">{label}</span>
  );
}

export function ProgressBar({
  name,
  progress: { done, total, percent },
}: {
  name?: string;
  progress: Report["progress"];
}) {
  const t = useTranslations("sprints");
  return (
    <div className="sprint-progress">
      {name && <span>{name}</span>}
      <progress max={100} value={percent} aria-label={t("progress")} />
      <strong>
        {done}/{total} · {percent}%
      </strong>
    </div>
  );
}
