import { useId, useRef, useState, type ComponentProps } from "react";
import { Tooltip } from "radix-ui";
import { useTranslations } from "next-intl";
import { Pencil1Icon, TrashIcon } from "@radix-ui/react-icons";
import { Choice } from "@/components/ui/Controls";
import { InitialsAvatar } from "@/components/ui/InitialsAvatar";
import { EntityAvatar } from "@/components/shared/EntityAvatar";
import type { DirectoryTeam } from "@/services/projectsApi";
import type { Team } from "@colen/shared";
import {
  TeamMembershipDialog,
  type MembershipAction,
} from "./TeamMembershipDialog";
import type { Editor } from "./Editor";
import styles from "./team-directory.module.css";

export function TeamDirectoryFilters({
  teams,
  teamId,
  selectTeam,
}: {
  teams: Team[];
  teamId: string;
  selectTeam: (id: string) => void;
}) {
  const t = useTranslations("projects");
  return (
    <div className={styles.filters}>
      <Choice
        label={t("team")}
        value={teamId}
        onChange={selectTeam}
        options={[
          { value: "all", label: t("all") },
          ...teams.map(({ id, name, avatarId }) => ({
            value: id,
            label: name,
            avatarId,
          })),
        ]}
      />
    </div>
  );
}

export function TeamDirectoryCard({
  team,
  expanded,
  toggle,
  editTeam,
  openEditor,
}: {
  team: DirectoryTeam;
  expanded: boolean;
  toggle: () => void;
  editTeam: () => void;
  openEditor: (props: Omit<ComponentProps<typeof Editor>, "close">) => void;
}) {
  const t = useTranslations("projects");
  const heading = useId(),
    rosterId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const teamUrl = "/teams/" + team.id;
  const [action, setAction] = useState<MembershipAction>();

  return (
    <article className={styles.card} aria-labelledby={heading}>
      <header className={styles.header}>
        <h3 id={heading} ref={headingRef} tabIndex={-1}>
          <EntityAvatar
            avatarId={team.avatarId}
            name={team.name}
            url={teamUrl}
            canEdit
          />
          {team.name}
        </h3>
        <button className="secondary" onClick={editTeam}>
          {t("editTeam")}
        </button>
        <button
          className="secondary destructive"
          onClick={() =>
            openEditor({
              title: t("deleteTeam"),
              fields: [],
              note: t("confirmDeleteTeam", { name: team.name }),
              request: { url: teamUrl, method: "DELETE" },
            })
          }
        >
          <TrashIcon aria-hidden="true" />
          {t("deleteTeam")}
        </button>
      </header>
      <p className={styles.detail}>
        {t(team.type === "FUNCTIONAL" ? "functional" : "cross")}
      </p>
      {team.description && (
        <p className={styles.description}>{team.description}</p>
      )}
      {team.members.length > 0 && (
        <ul
          id={rosterId}
          aria-label={t("membership")}
          className={styles.roster}
          data-expanded={expanded}
        >
          {team.members.map(({ userId, displayName, jobTitle }) => (
            <li className={styles.member} key={userId}>
              <InitialsAvatar name={displayName} />
              <span className={styles.memberText}>
                <span title={displayName}>{displayName}</span>
                {jobTitle && (
                  <span className={styles.detail} title={jobTitle}>
                    {jobTitle}
                  </span>
                )}
              </span>
              <button
                type="button"
                className={"icon-button " + styles.editJob}
                aria-label={t("editMemberJob", { name: displayName })}
                onClick={() =>
                  openEditor({
                    title: t("editJob"),
                    note: team.name + " · " + displayName,
                    fields: [
                      {
                        name: "jobTitle",
                        label: t("job"),
                        optional: true,
                        value: jobTitle ?? undefined,
                      },
                    ],
                    request: {
                      url: teamUrl + "/members/" + userId,
                      method: "PUT",
                    },
                  })
                }
              >
                <Pencil1Icon aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      {team.members.length > 3 && (
        <button
          className={`secondary ${styles.toggle}`}
          data-narrow-only={team.members.length <= 6}
          aria-expanded={expanded}
          aria-controls={rosterId}
          onClick={() => {
            if (expanded) headingRef.current?.focus();
            toggle();
          }}
        >
          {t(expanded ? "collapseRoster" : "showAllMembers")}
        </button>
      )}
      <div className={styles.memberActions}>
        <button
          type="button"
          className="secondary text-[14px]"
          onClick={() => setAction("add")}
        >
          {t("addMember")}
        </button>
        <Tooltip.Provider>
          <Tooltip.Root>
            <Tooltip.Trigger asChild>
              <button
                type="button"
                className="secondary text-[14px]"
                aria-disabled={!team.members.length}
                onClick={() => {
                  if (team.members.length) setAction("remove");
                }}
              >
                {t("removeTeamMember")}
              </button>
            </Tooltip.Trigger>
            {!team.members.length && (
              <Tooltip.Portal>
                <Tooltip.Content
                  sideOffset={6}
                  className="menu px-3 py-2 text-sm"
                >
                  {t("noTeamMembers")}
                </Tooltip.Content>
              </Tooltip.Portal>
            )}
          </Tooltip.Root>
        </Tooltip.Provider>
      </div>
      {action && (
        <TeamMembershipDialog
          team={team}
          action={action}
          close={() => setAction(undefined)}
        />
      )}
    </article>
  );
}
