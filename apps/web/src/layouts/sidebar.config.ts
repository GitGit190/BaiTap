import {
  BarChartIcon,
  ColumnsIcon,
  DashboardIcon,
  FileTextIcon,
  LayersIcon,
  MixerHorizontalIcon,
  PersonIcon,
  ReaderIcon,
  TimerIcon,
} from "@radix-ui/react-icons";
import type { Permission, Project, SessionProfile } from "@colen/shared";
import type { ComponentType, SVGProps } from "react";
import TeamsIcon from "@/assets/icons/Teams.svg";

type NavigationIcon = ComponentType<
  Pick<SVGProps<SVGSVGElement>, "width" | "height" | "aria-hidden">
>;

type Role = SessionProfile["user"]["role"];
type SidebarScope = {
  role: Role;
  project?: Project;
  teamId?: string;
};
type SidebarContext = SidebarScope & {
  projectPagePath: string;
  projectTeamPagePath: string;
};
type Visibility = {
  role?: Role;
  permissions?: readonly Permission[];
  requiresActiveProject?: boolean;
  requiresTeam?: boolean;
};
type SidebarItem = Visibility & {
  labelKey: string;
  icon: NavigationIcon;
  href: string | ((context: SidebarContext) => string);
};
type SidebarGroupConfig = Visibility & {
  id: string;
  scope?: "project";
  labelKey?: string;
  getLabel?: (context: SidebarContext) => string | undefined;
  items: readonly SidebarItem[];
};
export type ResolvedSidebarItem = {
  labelKey: string;
  icon: NavigationIcon;
  href: string;
};
export type ResolvedSidebarGroup = {
  id: string;
  scope?: "project";
  labelKey?: string;
  label?: string;
  items: ResolvedSidebarItem[];
};

const projectsItem = {
  labelKey: "projects",
  href: "/projects",
  icon: DashboardIcon,
} satisfies SidebarItem;

export const sidebarGroups: readonly SidebarGroupConfig[] = [
  {
    id: "administrator",
    role: "ADMIN",
    labelKey: "administrator",
    items: [
      projectsItem,
      { labelKey: "users", href: "/admin/users", icon: PersonIcon },
      {
        labelKey: "manageTeams",
        href: "/admin/teams",
        icon: MixerHorizontalIcon,
      },
    ],
  },
  {
    id: "member",
    role: "MEMBER",
    items: [
      projectsItem,
      { labelKey: "myTasks", href: "/my-tasks", icon: ColumnsIcon },
      { labelKey: "myTeams", href: "/my-teams", icon: MixerHorizontalIcon },
    ],
  },
  {
    id: "project",
    scope: "project",
    getLabel: ({ project }) => project?.name,
    items: [
      {
        labelKey: "list",
        href: ({ projectPagePath }) => `${projectPagePath}/list`,
        icon: ReaderIcon,
        permissions: ["VIEW_TASK"],
      },
      {
        labelKey: "board",
        href: ({ projectTeamPagePath }) => `${projectTeamPagePath}/board`,
        icon: ColumnsIcon,
        permissions: ["VIEW_TASK"],
        requiresTeam: true,
      },
      {
        labelKey: "backlog",
        href: ({ projectTeamPagePath }) => `${projectTeamPagePath}/backlog`,
        icon: LayersIcon,
        permissions: ["VIEW_TASK"],
        requiresTeam: true,
      },
      {
        labelKey: "sprints",
        href: ({ role, projectPagePath, projectTeamPagePath }) =>
          role === "ADMIN" ? `${projectPagePath}/sprints` : `${projectTeamPagePath}/sprints`,
        icon: TimerIcon,
        permissions: ["VIEW_SPRINT"],
        requiresTeam: true,
      },
      {
        labelKey: "projectElement",
        href: ({ projectPagePath }) => `${projectPagePath}/form-and-project-element/project-element`,
        icon: FileTextIcon,
      },
      {
        labelKey: "form",
        href: ({ projectPagePath }) => `${projectPagePath}/form-and-project-element/form`,
        icon: ReaderIcon,
      },
      {
        labelKey: "workflow",
        href: ({ projectPagePath }) => `${projectPagePath}/form-and-project-element/workflow`,
        icon: LayersIcon,
      },
      {
        labelKey: "reports",
        href: ({ projectTeamPagePath }) => `${projectTeamPagePath}/reports`,
        icon: BarChartIcon,
        permissions: ["VIEW_SPRINT", "VIEW_REPORT"],
        requiresTeam: true,
      },
      {
        labelKey: "members",
        href: ({ projectPagePath }) => `${projectPagePath}/settings/members`,
        icon: PersonIcon,
        permissions: ["MANAGE_PERMISSIONS"],
        requiresActiveProject: true,
      },
      {
        labelKey: "teams",
        href: ({ projectPagePath }) => `${projectPagePath}/settings/teams`,
        icon: TeamsIcon,
        role: "ADMIN",
        requiresActiveProject: true,
      },
    ],
  },
];

function canDisplay(rule: Visibility, { role, project }: SidebarContext) {
  return (
    (!rule.role || rule.role === role) &&
    (!rule.permissions ||
      rule.permissions.every((permission) =>
        project?.permissions.includes(permission),
      )) &&
    (!rule.requiresTeam || Boolean(project?.teams.length)) &&
    (!rule.requiresActiveProject || (project && !project.archivedAt))
  );
}

export function resolveSidebarGroups(scope: SidebarScope): ResolvedSidebarGroup[] {
  const projectPagePath = scope.project ? `/projects/${scope.project.key}` : "";
  const context = {
    ...scope,
    projectPagePath,
    projectTeamPagePath: `${projectPagePath}/teams/${scope.teamId ?? "choose"}`,
  };
  return sidebarGroups.flatMap((group) => {
    if (
      (group.scope === "project" && !context.project) ||
      !canDisplay(group, context)
    ) {
      return [];
    }
    const items = group.items
      .filter((item) => canDisplay(item, context))
      .map((item) => ({
        labelKey: item.labelKey,
        icon: item.icon,
        href: typeof item.href === "function" ? item.href(context) : item.href,
      }));
    if (!items.length) return [];
    return [
      {
        id:
          group.scope === "project"
            ? `${group.id}-${context.project?.id}`
            : group.id,
        scope: group.scope,
        labelKey: group.labelKey,
        label: group.getLabel?.(context),
        items,
      },
    ];
  });
}
