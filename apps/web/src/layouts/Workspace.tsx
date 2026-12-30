"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { DropdownMenu } from "radix-ui";
import { ChevronDownIcon, HamburgerMenuIcon } from "@radix-ui/react-icons";
import { resolveSidebarGroups } from "./sidebar.config";
import { ProjectNavigator } from "./ProjectNavigator";
import {
  saveSidebarPreference,
  useSidebarPreference,
} from "./sidebar-preferences";
import { Choice } from "@/components/ui/Controls";
import { Preferences } from "@/components/shared/Preferences";
import { Brand } from "@/components/shared/Brand";
import { ProjectHeadingSelector } from "./ProjectHeadingSelector";
import { EntityAvatar } from "@/components/shared/EntityAvatar";
import { Session, AccountMenu } from "@/features/auth/Session";
import type { SessionProfile, Project, ProjectTeam } from "@colen/shared";

const compactNavigationQuery = "(width < 1024px)";

function subscribeToCompactNavigation(onChange: () => void) {
  const media = window.matchMedia(compactNavigationQuery);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function usesCompactNavigation() {
  return window.matchMedia(compactNavigationQuery).matches;
}

export type Scope = {
  profile: SessionProfile;
  admin: boolean;
  project?: Project;
  pair?: ProjectTeam;
  path: string;
  activeSection: string;
  projectApiPath: string;
  projectTeamApiPath: string;
  teamSelector?: React.ReactNode;
};
export type ProjectScope = Scope & { project: Project };
export function Workspace({
  children,
  overlay = false,
}: {
  children: (scope: Scope) => React.ReactNode;
  overlay?: boolean;
}) {
  return (
    <Session>
      {(profile) => (
        <Frame profile={profile} overlay={overlay}>
          {children}
        </Frame>
      )}
    </Session>
  );
}
function Frame({
  children,
  profile,
  overlay,
}: {
  children: (scope: Scope) => React.ReactNode;
  profile: SessionProfile;
  overlay: boolean;
}) {
  const pathname = usePathname();
  const previousPath = useRef(pathname);
  const isUserDetailRoute = /^\/admin\/users\/[^/]+\/?$/.test(pathname);
  const path = !overlay && isUserDetailRoute ? previousPath.current : pathname;
  useEffect(() => {
    if (!isUserDetailRoute) previousPath.current = pathname;
  }, [isUserDetailRoute, pathname]);
  const router = useRouter(),
    t = useTranslations("projects");
  const compact = useSyncExternalStore(
    subscribeToCompactNavigation,
    usesCompactNavigation,
    () => false,
  );
  const navigationLabel = useTranslations("common")("navigation");
  const pathSegments = path.split("/").filter(Boolean);
  const [routeRoot, projectKey, projectSubroute, routeTeamId] = pathSegments;
  const activeSection = pathSegments.at(-1) ?? "projects";
  const hasProjectRoute = routeRoot === "projects" && Boolean(projectKey);
  const project = hasProjectRoute
    ? profile.projects.find((candidate) => candidate.key === projectKey)
    : undefined;
  const routePair = project?.teams.find((team) => team.teamId === routeTeamId);
  const pair =
    routePair ??
    (projectSubroute !== "teams" && project?.teams.length === 1
      ? project.teams[0]
      : undefined);
  const admin = profile.user.role === "ADMIN";
  const projectApiPath = project ? `/projects/${project.id}` : "";
  const projectTeamApiPath =
    project && pair ? `${projectApiPath}/teams/${pair.teamId}` : "";
  const projectPagePath = project ? `/projects/${project.key}` : "";
  const preferencePrefix = `colen:sidebar:${profile.user.id}`;
  const projectPreference = `${preferencePrefix}:project`;
  const recentProjectId = useSidebarPreference(projectPreference);
  const sidebarProject = hasProjectRoute
    ? project
    : profile.projects.find(
        (candidate) =>
          candidate.id === recentProjectId && !candidate.archivedAt,
      );
  const teamPreference =
    sidebarProject && `${preferencePrefix}:team:${sidebarProject.id}`;
  const recentTeamId = useSidebarPreference(teamPreference);
  const sidebarPair =
    routePair ??
    sidebarProject?.teams.find((team) => team.teamId === recentTeamId) ??
    (sidebarProject?.teams.length === 1 ? sidebarProject.teams[0] : undefined);

  const visitedProjectId =
    project && !project.archivedAt ? project.id : undefined;
  const visitedTeamId = routePair?.teamId;
  useEffect(() => {
    if (visitedProjectId)
      saveSidebarPreference(projectPreference, visitedProjectId);
    if (visitedProjectId && teamPreference && visitedTeamId) {
      saveSidebarPreference(teamPreference, visitedTeamId);
    }
  }, [projectPreference, teamPreference, visitedProjectId, visitedTeamId]);

  const navigationGroups = resolveSidebarGroups({
    role: profile.user.role,
    project: sidebarProject,
    teamId: sidebarPair?.teamId,
  });
  const projectNavigation = hasProjectRoute
    ? navigationGroups.find((group) => group.scope === "project")
    : undefined;
  const sidebarNavigationGroups = navigationGroups.filter(
    (group) => group.scope !== "project",
  );
  const groupLabel = (group: (typeof navigationGroups)[number]) =>
    group.labelKey ? t(group.labelKey) : group.label;
  const title =
    routeRoot === "my-tasks"
      ? "myTasks"
      : routeRoot === "my-teams"
        ? "myTeams"
        : routeRoot === "admin" && projectKey === "users" && projectSubroute
          ? "userDetail"
          : routeRoot === "admin" && activeSection === "teams"
            ? "roster"
            : projectSubroute === "sprints"
              ? "sprints"
              : t.has(activeSection)
                ? activeSection
                : "projects";
  const chooseTeam = project && projectSubroute === "teams";
  const teamSelector =
    chooseTeam && project.teams.length > 0 ? (
      <Choice
        label={t("team")}
        placeholder={t("choose")}
        value={pair?.teamId ?? ""}
        selectable={project.teams.length > 1}
        options={project.teams.map((p) => ({
          value: p.teamId,
          label: p.name,
          avatarId: p.avatarId,
        }))}
        onChange={(selectedTeamId) =>
          router.push(
            `${projectPagePath}/teams/${selectedTeamId}/${activeSection}`,
          )
        }
      />
    ) : null;
  const renderLinks = (items: (typeof navigationGroups)[number]["items"]) =>
    items.map(({ labelKey, href, icon: Icon }) => {
      const link = (
        <Link
          key={href}
          aria-current={path === href ? "page" : undefined}
          href={href}
        >
          <Icon width={18} height={18} aria-hidden />
          <span>{t(labelKey)}</span>
        </Link>
      );
      return compact ? (
        <DropdownMenu.Item key={href} asChild className="option">
          {link}
        </DropdownMenu.Item>
      ) : (
        link
      );
    });
  const content =
    (routeRoot === "projects" && projectKey && !project) ||
    (routeRoot === "admin" && !admin) ? (
      <p>{t("noAccess")}</p>
    ) : chooseTeam && !pair ? (
      <>
        {teamSelector && <div className="team-toolbar">{teamSelector}</div>}
        <div className="empty">
          {t(project.teams.length ? "choose" : "empty")}
        </div>
      </>
    ) : (
      children({
        profile,
        admin,
        project,
        pair,
        path,
        activeSection,
        projectApiPath,
        projectTeamApiPath,
        teamSelector,
      })
    );
  if (overlay) return content;
  return (
    <div className="workspace">
      <aside className="rail">
        <div className="rail-header">
          <Link className="rail-brand" href="/projects">
            <Brand />
          </Link>
          {compact && <WorkspaceAccount user={profile.user} compact />}
        </div>
        {compact ? (
          <div className="compact-navigation">
            <DropdownMenu.Root key={path} modal={false}>
              <DropdownMenu.Trigger className="compact-navigation-trigger">
                <HamburgerMenuIcon aria-hidden />
                {navigationLabel}
                <ChevronDownIcon aria-hidden />
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content
                  className="menu compact-navigation-menu"
                  side="bottom"
                  align="start"
                  sideOffset={4}
                  collisionPadding={8}
                >
                  {sidebarNavigationGroups.map((group) => {
                    const label = groupLabel(group);
                    return (
                      <DropdownMenu.Group key={group.id}>
                        {label && (
                          <DropdownMenu.Label className="navigation-group-label">
                            {group.labelKey ? label : <span>{label}</span>}
                          </DropdownMenu.Label>
                        )}
                        {renderLinks(group.items)}
                      </DropdownMenu.Group>
                    );
                  })}
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
          </div>
        ) : (
          <>
            <nav className="rail-navigation" aria-label={navigationLabel}>
              {sidebarNavigationGroups.map((group) => {
                const label = groupLabel(group);
                return label ? (
                  <NavigationGroup key={group.id} label={label}>
                    {renderLinks(group.items)}
                  </NavigationGroup>
                ) : (
                  <div key={group.id} className="navigation-links">
                    {renderLinks(group.items)}
                  </div>
                );
              })}
            </nav>
            <div className="rail-preferences">
              <Preferences />
            </div>
            <WorkspaceAccount user={profile.user} />
          </>
        )}
      </aside>
      <main className="workspace-main">
        <div className="canvas">
          {!(routeRoot === "projects" && !projectKey) && (
            <div className="section-heading">
              <div className="page-heading">
                {project && (
                  <div className="page-heading-context">
                    <EntityAvatar
                      avatarId={project.avatarId}
                      name={project.name}
                      url={`/projects/${project.id}`}
                      canEdit={admin && !project.archivedAt}
                      size={20}
                    />
                    <ProjectHeadingSelector
                      profile={profile}
                      project={project}
                    />
                  </div>
                )}
                <h1>{t(title)}</h1>
              </div>
            </div>
          )}
          {projectNavigation && (
            <ProjectNavigator
              items={projectNavigation.items}
              activePath={path}
              label={navigationLabel}
            />
          )}
          {content}
        </div>
      </main>
    </div>
  );
}

function WorkspaceAccount({
  user,
  compact = false,
}: {
  user: SessionProfile["user"];
  compact?: boolean;
}) {
  return (
    <div className="account">
      <div className="account-identity">
        <strong title={user.displayName}>{user.displayName}</strong>
        {!compact && <span title={user.email}>{user.email}</span>}
      </div>
      <AccountMenu
        preferences={compact ? <Preferences /> : undefined}
        email={compact ? user.email : undefined}
      />
    </div>
  );
}

function NavigationGroup({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  const [expanded, setExpanded] = useState(true);
  return (
    <section>
      <button
        type="button"
        className="navigation-group-label"
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
      >
        <span>{label}</span>
        <ChevronDownIcon aria-hidden />
      </button>
      {expanded && <div className="navigation-links">{children}</div>}
    </section>
  );
}
