import {
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentProps,
  type ReactElement,
} from "react";
import { Tooltip } from "radix-ui";
import { useTranslations } from "next-intl";
import { TrashIcon } from "@radix-ui/react-icons";
import { Choice } from "@/components/ui/Controls";
import { InitialsAvatar } from "@/components/ui/InitialsAvatar";
import { projectsApi, type DirectoryTeam } from "@/services/projectsApi";
import type { Team, User } from "@colen/shared";
import type { Editor } from "./Editor";
import styles from "./team-directory.module.css";

export function TeamDirectoryFilters({
  teams,
  teamId,
  selectTeam,
  member,
  selectMember,
}: {
  teams: Team[];
  teamId: string;
  selectTeam: (id: string) => void;
  member?: User;
  selectMember: (user?: User) => void;
}) {
  const t = useTranslations("projects"),
    c = useTranslations("common");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const normalized = search.trim().toLowerCase();
  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(normalized), 300);
    return () => window.clearTimeout(timer);
  }, [normalized]);

  const searching = !!normalized && query === normalized;
  const users = projectsApi.useDirectoryUsersInfiniteQuery(
    { q: query },
    { skip: !searching },
  );
  const results = searching
    ? (users.currentData?.pages.flatMap((page) => page.items) ?? [])
    : [];
  const status =
    !searching || users.isFetching
      ? c("loading")
      : users.isError
        ? c("offline")
        : !results.length
          ? t("noUsersFound")
          : "";

  return (
    <div className={styles.filters}>
      <Choice
        label={t("team")}
        value={teamId}
        onChange={selectTeam}
        options={[
          { value: "all", label: t("all") },
          ...teams.map(({ id, name }) => ({ value: id, label: name })),
        ]}
      />
      <input
        type="search"
        value={search}
        maxLength={254}
        aria-label={t("searchUsers")}
        placeholder={t("searchUsers")}
        onChange={(event) => {
          setSearch(event.target.value);
          selectMember(undefined);
        }}
      />
      {normalized && (
        <div className={styles.results}>
          {results.length > 0 && (
            <Choice
              label={t("user")}
              externalLabel
              placeholder={t("selectUserResult")}
              value={member?.id ?? ""}
              onChange={(id) =>
                selectMember(results.find((user) => user.id === id))
              }
              options={results.map((user) => ({
                value: user.id,
                label: `${user.displayName} · ${user.email}`,
              }))}
            />
          )}
          {searching && users.isError ? (
            <button
              className="secondary"
              onClick={() =>
                users.isFetchNextPageError
                  ? users.fetchNextPage()
                  : users.refetch()
              }
            >
              {c("retry")}
            </button>
          ) : searching && users.hasNextPage ? (
            <button
              className="secondary"
              disabled={users.isFetching}
              onClick={() => void users.fetchNextPage()}
            >
              {t("moreUserResults")}
            </button>
          ) : null}
          {status && (
            <span className="subtle" role="status">
              {status}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

export function TeamDirectoryCard({
  team,
  member,
  expanded,
  toggle,
  editTeam,
  openEditor,
}: {
  team: DirectoryTeam;
  member?: User;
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
  const memberUrl = teamUrl + "/members/" + member?.id;
  const membership = team.members.find(({ userId }) => userId === member?.id);
  const memberAction = membership ? "editJob" : "addMember";
  const addDisabledReason = !member
    ? t("selectMemberForAction")
    : member.disabledAt
      ? t("inactiveMemberForAction")
      : undefined;
  const removeDisabledReason = !member
    ? t("selectMemberForAction")
    : !membership
      ? t("notOnTeamForAction")
      : undefined;

  return (
    <article className={styles.card} aria-labelledby={heading}>
      <header className={styles.header}>
        <h3 id={heading} ref={headingRef} tabIndex={-1}>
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
      <Tooltip.Provider>
        <div className={styles.memberActions}>
          <MemberActionTooltip reason={addDisabledReason}>
            <button
              className="secondary"
              disabled={!!addDisabledReason}
              onClick={() =>
                openEditor({
                  title: t(memberAction),
                  note: team.name + " · " + member?.email,
                  fields: [
                    {
                      name: "jobTitle",
                      label: t("job"),
                      optional: true,
                      value: membership?.jobTitle ?? undefined,
                    },
                  ],
                  request: { url: memberUrl, method: "PUT" },
                })
              }
            >
              {t(memberAction)}
            </button>
          </MemberActionTooltip>
          <MemberActionTooltip reason={removeDisabledReason}>
            <button
              className="secondary"
              disabled={!!removeDisabledReason}
              onClick={() =>
                openEditor({
                  title: t("removeTeamMember"),
                  fields: [],
                  note: team.name + " · " + member?.email,
                  request: { url: memberUrl, method: "DELETE" },
                })
              }
            >
              {t("removeTeamMember")}
            </button>
          </MemberActionTooltip>
        </div>
      </Tooltip.Provider>
    </article>
  );
}

function MemberActionTooltip({
  reason,
  children,
}: {
  reason?: string;
  children: ReactElement;
}) {
  if (!reason) return children;

  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>
        <span
          tabIndex={0}
          className="inline-flex cursor-not-allowed [&>button]:pointer-events-none"
        >
          {children}
        </span>
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content
          sideOffset={6}
          collisionPadding={12}
          className="menu max-w-[min(20rem,calc(100vw-24px))] px-3 py-2 text-sm wrap-anywhere"
        >
          {reason}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}
