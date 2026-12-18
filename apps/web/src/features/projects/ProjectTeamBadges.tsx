import { useTranslations } from "next-intl";
import Link from "next/link";
import { Popover } from "radix-ui";
import type { ProjectTeam } from "@colen/shared";
import styles from "./projects.module.css";

const visibleBadgeLimit = 3;
const graphemes = new Intl.Segmenter();

export function ProjectTeamBadges({
  teams,
  projectHref,
  canViewBoard,
}: {
  teams: ProjectTeam[];
  projectHref: string;
  canViewBoard: boolean;
}) {
  const t = useTranslations("projects");
  if (!teams.length) return null;

  function teamName(team: ProjectTeam) {
    return canViewBoard ? (
      <Link href={`${projectHref}/teams/${team.teamId}/board`}>
        {team.name}
      </Link>
    ) : (
      team.name
    );
  }

  const hiddenTeams = teams.slice(visibleBadgeLimit);
  return (
    <div className={styles.teamBadges} role="group" aria-label={t("teams")}>
      {teams.slice(0, visibleBadgeLimit).map((team) => (
        <Popover.Root key={team.id}>
          <Popover.Trigger className={styles.teamBadge} aria-label={team.name}>
            <span className={styles.teamAbbreviation} aria-hidden="true">
              {Array.from(
                graphemes.segment(team.name),
                ({ segment }) => segment,
              )
                .slice(0, 4)
                .join("")}
            </span>
            <span className={styles.teamExpandedName} aria-hidden="true">
              {team.name}
            </span>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content
              className={`menu ${styles.teamPopover}`}
              aria-label={t("team")}
              align="end"
              sideOffset={6}
              collisionPadding={8}
            >
              {teamName(team)}
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      ))}
      {hiddenTeams.length > 0 && (
        <Popover.Root>
          <Popover.Trigger
            className={styles.teamBadge}
            aria-label={t("moreTeams", { count: hiddenTeams.length })}
          >
            +{hiddenTeams.length}
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content
              className={`menu ${styles.teamPopover}`}
              aria-label={t("moreTeams", { count: hiddenTeams.length })}
              align="end"
              sideOffset={6}
              collisionPadding={8}
            >
              <ul className={styles.hiddenTeams}>
                {hiddenTeams.map((team) => (
                  <li key={team.id}>{teamName(team)}</li>
                ))}
              </ul>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      )}
    </div>
  );
}
