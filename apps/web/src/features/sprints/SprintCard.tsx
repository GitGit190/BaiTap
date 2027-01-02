import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ArrowDownIcon, ArrowUpIcon } from "@radix-ui/react-icons";
import type { Sprint } from "@colen/shared";
import type { ProjectScope } from "@/layouts/Workspace";
import { Progress } from "./Reports";
import {
  SprintDates,
  SprintDeadline,
  SprintState,
  SprintTeam,
} from "./SprintMeta";

export function SprintCard({
  scope,
  sprint,
  onOpen,
  actions,
}: {
  scope: ProjectScope;
  sprint: Sprint;
  onOpen?: () => void;
  actions?: ReactNode;
}) {
  return (
    <article
      className="panel project-card sprint-card"
      data-state={sprint.state}
    >
      <div className="sprint-card-main">
        <div className="sprint-card-title">
          <h2>
            {onOpen ? (
              <button type="button" onClick={onOpen}>
                {sprint.name}
              </button>
            ) : (
              sprint.name
            )}
          </h2>
          <SprintState state={sprint.state} />
          {sprint.state === "ACTIVE" && <SprintDeadline sprint={sprint} />}
        </div>
        <div className="sprint-card-meta">
          {scope.pair && <SprintTeam pair={scope.pair} />}
          <SprintDates sprint={sprint} />
        </div>
      </div>
      {sprint.startedAt &&
        scope.project.permissions.includes("VIEW_REPORT") && (
          <div className="sprint-card-progress">
            <Progress scope={scope} sprint={sprint} showName={false} />
          </div>
        )}
      {actions && <div className="sprint-card-actions">{actions}</div>}
    </article>
  );
}

export function ReorderButtons({
  index,
  count,
  disabled,
  onMove,
}: {
  index: number;
  count: number;
  disabled: boolean;
  onMove: (position: number) => void;
}) {
  const t = useTranslations("sprints");
  return (
    <div className="flex">
      <button
        type="button"
        className="icon-button"
        aria-label={t("up")}
        title={t("up")}
        disabled={index === 0 || disabled}
        onClick={() => onMove(index - 1)}
      >
        <ArrowUpIcon />
      </button>
      <button
        type="button"
        className="icon-button"
        aria-label={t("down")}
        title={t("down")}
        disabled={index === count - 1 || disabled}
        onClick={() => onMove(index + 1)}
      >
        <ArrowDownIcon />
      </button>
    </div>
  );
}
