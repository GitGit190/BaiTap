"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { ChevronDownIcon } from "@radix-ui/react-icons";
import { resolveSidebarGroups } from "./sidebar.config";
import { Choice } from "@/components/ui/Controls";
import { Preferences } from "@/components/shared/Preferences";
import { Brand } from "@/components/shared/Brand";
import { Session, AccountMenu } from "@/features/auth/Session";
import type { SessionProfile, Project, ProjectTeam } from "@colen/shared";

export type Scope = {
  profile: SessionProfile;
  admin: boolean;
  project?: Project;
  pair?: ProjectTeam;
  path: string;
  activeSection: string;
  projectApiPath: string;
  projectTeamApiPath: string;
};
export type ProjectScope = Scope & { project: Project };
export function Workspace({
  children,
}: {
  children: (scope: Scope) => React.ReactNode;
}) {
  return (
    <Session>
      {(profile) => <Frame profile={profile}>{children}</Frame>}
    </Session>
  );
}
function Frame({
  children,
  profile,
}: {
  children: (scope: Scope) => React.ReactNode;
  profile: SessionProfile;
}) {
  const path = usePathname(),
    router = useRouter(),
    t = useTranslations("projects");
  const pathSegments = path.split("/").filter(Boolean);
  const [routeRoot, projectKey, projectSubroute, routeTeamId] = pathSegments;
  const activeSection = pathSegments.at(-1) ?? "projects";
  const project =
    routeRoot === "projects"
      ? profile.projects.find((candidate) => candidate.key === projectKey)
      : undefined;
  const pair =
    project?.teams.find((team) => team.teamId === routeTeamId) ??
    (projectSubroute !== "teams" && project?.teams.length === 1
      ? project.teams[0]
      : undefined);
  const admin = profile.user.role === "ADMIN";
  const projectApiPath = project ? `/projects/${project.id}` : "";
  const projectTeamApiPath =
    project && pair ? `${projectApiPath}/teams/${pair.teamId}` : "";
  const projectPagePath = project ? `/projects/${project.key}` : "";
  const navigationGroups = resolveSidebarGroups({
    role: profile.user.role,
    project,
    projectPagePath,
    projectTeamPagePath:
      projectPagePath + "/teams/" + (pair?.teamId ?? "choose"),
  });
  const groupLabel = (group: (typeof navigationGroups)[number]) =>
    group.labelKey ? t(group.labelKey) : group.label;
  const title =
    routeRoot === "my-tasks"
      ? "myTasks"
      : routeRoot === "my-teams"
        ? "myTeams"
        : routeRoot === "admin" && activeSection === "teams"
          ? "roster"
          : t.has(activeSection)
            ? activeSection
            : "projects";
  const chooseTeam = project && projectSubroute === "teams";
  const renderLinks = (items: (typeof navigationGroups)[number]["items"]) =>
    items.map(({ labelKey, href, icon: Icon }) => (
      <Link
        key={href}
        aria-current={path === href ? "page" : undefined}
        href={href}
      >
        <Icon width={18} height={18} aria-hidden />
        <span>{t(labelKey)}</span>
      </Link>
    ));
  return (
    <div className="workspace">
      <aside className="rail">
        <Link className="rail-brand" href="/projects">
          <Brand />
        </Link>
        <nav className="rail-navigation">
          {navigationGroups.map((group) => {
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
        <div className="account">
          <div className="account-identity">
            <strong title={profile.user.displayName}>
              {profile.user.displayName}
            </strong>
            <span title={profile.user.email}>{profile.user.email}</span>
          </div>
          <AccountMenu />
        </div>
      </aside>
      <main className="workspace-main">
        <div className="canvas">
          <div className="section-heading">
            <h1>
              {project && activeSection === "board" ? project.name : t(title)}
            </h1>
            {chooseTeam && project.teams.length > 0 && (
              <Choice
                label={t("team")}
                placeholder={t("choose")}
                value={pair?.teamId ?? ""}
                options={project.teams.map((p) => ({
                  value: p.teamId,
                  label: p.name,
                }))}
                onChange={(selectedTeamId) =>
                  router.push(
                    `${projectPagePath}/teams/${selectedTeamId}/${activeSection}`,
                  )
                }
              />
            )}
          </div>
          {(routeRoot === "projects" && projectKey && !project) ||
          (routeRoot === "admin" && !admin) ? (
            <p>{t("noAccess")}</p>
          ) : chooseTeam && !pair ? (
            <div className="empty">
              {t(project.teams.length ? "choose" : "empty")}
            </div>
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
            })
          )}
        </div>
      </main>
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
