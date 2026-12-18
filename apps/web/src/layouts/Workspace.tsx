"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  DashboardIcon,
  PersonIcon,
  ReaderIcon,
  ColumnsIcon,
  LayersIcon,
  BarChartIcon,
  TimerIcon,
  GearIcon,
  ActivityLogIcon,
  ChevronDownIcon,
  MixerHorizontalIcon,
} from "@radix-ui/react-icons";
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
  area: string;
  base: string;
  teamBase: string;
  page: string;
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
  const [, root, key, group, teamId] = path.split("/");
  const project = profile.projects.find((p) => p.key === key);
  const pair =
    project?.teams.find((x) => x.teamId === teamId) ??
    (group !== "teams" && project?.teams.length === 1
      ? project.teams[0]
      : undefined);
  const admin = profile.user.role === "ADMIN";
  const area = path.split("/").at(-1)!,
    base = project ? "/projects/" + project.id : "",
    teamBase = pair ? base + "/teams/" + pair.teamId : "",
    page = project ? "/projects/" + project.key : "";
  const links: NavLink[] = [];
  if (project) {
    const teamPage = page + "/teams/" + (pair?.teamId ?? "choose");
    if (project.permissions.includes("VIEW_TASK"))
      links.push(
        ["list", page + "/list", ReaderIcon],
        ["board", teamPage + "/board", ColumnsIcon],
        ["backlog", teamPage + "/backlog", LayersIcon],
      );
    if (project.permissions.includes("VIEW_SPRINT"))
      links.push(["sprints", teamPage + "/sprints", TimerIcon]);
    if (project.permissions.includes("VIEW_REPORT"))
      links.push(["reports", teamPage + "/reports", BarChartIcon]);
    if (
      !project.archivedAt &&
      project.permissions.includes("MANAGE_PERMISSIONS")
    )
      links.push(["members", page + "/settings/members", PersonIcon]);
    if (admin && !project.archivedAt)
      links.push(["teams", page + "/settings/teams", GearIcon]);
    if (project.permissions.includes("VIEW_AUDIT"))
      links.push(["activity", page + "/settings/activity", ActivityLogIcon]);
  }
  const globalLinks: NavLink[] = [["projects", "/projects", DashboardIcon]];
  if (admin)
    globalLinks.push(
      ["users", "/admin/users", PersonIcon],
      ["roster", "/admin/teams", MixerHorizontalIcon],
    );
  else
    globalLinks.push(
      ["myTasks", "/my-tasks", ColumnsIcon],
      ["myTeams", "/my-teams", MixerHorizontalIcon],
    );
  const title =
    root === "my-tasks"
      ? "myTasks"
      : root === "my-teams"
        ? "myTeams"
        : root === "admin" && area === "teams"
          ? "roster"
          : t.has(area)
            ? area
            : "projects";
  const chooseTeam = project && group === "teams";
  const renderLinks = (items: NavLink[]) =>
    items.map(([label, href, Icon]) => (
      <Link
        key={href}
        aria-current={path === href ? "page" : undefined}
        href={href}
      >
        <Icon width={18} height={18} aria-hidden />
        <span>{t(label)}</span>
      </Link>
    ));
  return (
    <div className="workspace">
      <aside className="rail">
        <Link className="rail-brand" href="/projects">
          <Brand />
        </Link>
        <nav className="rail-navigation">
          {admin ? (
            <NavigationGroup label={t("administrator")}>
              {renderLinks(globalLinks)}
            </NavigationGroup>
          ) : (
            <div className="navigation-links">{renderLinks(globalLinks)}</div>
          )}
          {project && links.length > 0 && (
            <NavigationGroup key={project.id} label={project.name}>
              {renderLinks(links)}
            </NavigationGroup>
          )}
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
            <h1>{project && area === "board" ? project.name : t(title)}</h1>
            {chooseTeam && project.teams.length > 0 && (
              <Choice
                label={t("team")}
                placeholder={t("choose")}
                value={pair?.teamId ?? ""}
                options={project.teams.map((p) => ({
                  value: p.teamId,
                  label: p.name,
                }))}
                onChange={(v) => router.push(page + "/teams/" + v + "/" + area)}
              />
            )}
          </div>
          {(root === "projects" && key && !project) ||
          (root === "admin" && !admin) ? (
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
              area,
              base,
              teamBase,
              page,
            })
          )}
        </div>
      </main>
    </div>
  );
}

type NavLink = [label: string, href: string, icon: typeof DashboardIcon];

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
