import {
  ActivityLogIcon,
  BarChartIcon,
  ColumnsIcon,
  DashboardIcon,
  GearIcon,
  LayersIcon,
  MixerHorizontalIcon,
  PersonIcon,
  ReaderIcon,
  TimerIcon,
} from "@radix-ui/react-icons";
import type { Permission, Project, SessionProfile } from "@colen/shared";

type Role = SessionProfile["user"]["role"];
type SidebarContext = {
  role: Role;
  project?: Project;
  projectPagePath: string;
  projectTeamPagePath: string;
};
type Visibility = {
  role?: Role;
  permission?: Permission;
  requiresActiveProject?: boolean;
};
type SidebarItem = Visibility & {
  labelKey: string;
  icon: typeof DashboardIcon;
  href: string | ((context: SidebarContext) => string);
};
type SidebarGroupConfig = Visibility & {
  id: string;
  scope?: "project";
  labelKey?: string;
  getLabel?: (context: SidebarContext) => string | undefined;
  items: readonly SidebarItem[];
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
        permission: "VIEW_TASK",
      },
      {
        labelKey: "board",
        href: ({ projectTeamPagePath }) => `${projectTeamPagePath}/board`,
        icon: ColumnsIcon,
        permission: "VIEW_TASK",
      },
      {
        labelKey: "backlog",
        href: ({ projectTeamPagePath }) => `${projectTeamPagePath}/backlog`,
        icon: LayersIcon,
        permission: "VIEW_TASK",
      },
      {
        labelKey: "sprints",
        href: ({ projectTeamPagePath }) => `${projectTeamPagePath}/sprints`,
        icon: TimerIcon,
        permission: "VIEW_SPRINT",
      },
      {
        labelKey: "reports",
        href: ({ projectTeamPagePath }) => `${projectTeamPagePath}/reports`,
        icon: BarChartIcon,
        permission: "VIEW_REPORT",
      },
      {
        labelKey: "members",
        href: ({ projectPagePath }) => `${projectPagePath}/settings/members`,
        icon: PersonIcon,
        permission: "MANAGE_PERMISSIONS",
        requiresActiveProject: true,
      },
      {
        labelKey: "teams",
        href: ({ projectPagePath }) => `${projectPagePath}/settings/teams`,
        icon: GearIcon,
        role: "ADMIN",
        requiresActiveProject: true,
      },
      {
        labelKey: "activity",
        href: ({ projectPagePath }) => `${projectPagePath}/settings/activity`,
        icon: ActivityLogIcon,
        permission: "VIEW_AUDIT",
      },
    ],
  },
];

function canDisplay(rule: Visibility, { role, project }: SidebarContext) {
  return (
    (!rule.role || rule.role === role) &&
    (!rule.permission || project?.permissions.includes(rule.permission)) &&
    (!rule.requiresActiveProject || (project && !project.archivedAt))
  );
}

export function resolveSidebarGroups(context: SidebarContext) {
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
        labelKey: group.labelKey,
        label: group.getLabel?.(context),
        items,
      },
    ];
  });
}
