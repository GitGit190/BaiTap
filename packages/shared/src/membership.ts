export type MembershipTarget = { kind: "team" | "project"; id: string };

export type MembershipImpact = {
  tasks: {
    id: string;
    code: string;
    title: string;
    completed: boolean;
    projectTeamId: string;
  }[];
  members: {
    id: string;
    displayName: string;
    projectTeamId: string;
    teamName: string;
    jobTitle: string | null;
  }[];
};

export type MembershipRemoval = {
  keepCompleted: boolean;
  reassignOpen: boolean;
  assignments: { taskId: string; userId: string }[];
};
