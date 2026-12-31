import type { Page, Project, TaskCard, Team, User } from "./domain";

export type UserTaskHistoryRow = Pick<
  TaskCard,
  "id" | "code" | "title" | "status" | "deletedAt"
> & {
  projectId: string;
  projectName: string;
  teamName: string;
  currentProjectTeamId: string;
  at: string;
};

export type UserDetail = {
  user: User;
  teams: (Pick<Team, "id" | "name" | "type" | "avatarId"> & {
    jobTitle: string | null;
  })[];
  projects: (Pick<
    Project,
    "id" | "key" | "name" | "avatarId" | "archivedAt"
  > & {
    preset: "MANAGER" | "BASE_MEMBER" | null;
    teams: {
      id: string;
      name: string;
      avatarId: Team["avatarId"];
      type: Team["type"];
      jobTitle: string | null;
    }[];
  })[];
  history: Page<UserTaskHistoryRow>;
};

export const completionPeriods = ["year", "month", "week"] as const;
export type CompletionPeriod = (typeof completionPeriods)[number];
export type UserCompletionReport = {
  timeZone: "Asia/Ho_Chi_Minh";
  start: string;
  end: string;
  previous: string;
  next: string;
  points: { date: string; done: number }[];
};
