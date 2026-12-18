import { baseApi } from "./baseApi";
import type { RequestOptions } from "@/axios/axios";
import type {
  Page,
  Permission,
  Person,
  Project,
  Team,
  User,
} from "@colen/shared";
export type Member = {
  user: Person;
  preset: "MANAGER" | "BASE_MEMBER";
  permissions: Permission[];
  version: number;
};
export type DirectoryTeam = Team & {
  members: { userId: string; displayName: string; jobTitle: string | null }[];
};
const directoryPages = {
  initialPageParam: 1,
  getNextPageParam: ({ meta }: Page<unknown>) =>
    meta.page < meta.totalPages ? meta.page + 1 : undefined,
};
type Audit = {
  id: string;
  actorId: string;
  action: string;
  entityId: string;
  before: object | null;
  after: object | null;
  at: string;
};
export const projectsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    projects: build.query<Project[], void>({
      query: () => ({ url: "/projects" }),
      providesTags: ["Project"],
    }),
    directoryUsers: build.infiniteQuery<
      Page<User>,
      { q: string; role?: User["role"] },
      number
    >({
      infiniteQueryOptions: directoryPages,
      keepUnusedDataFor: 30,
      query: ({ pageParam, queryArg }) => ({
        url: "/directory/users",
        params: {
          ...queryArg,
          q: queryArg.q || undefined,
          page: pageParam,
          pageSize: 40,
        },
      }),
      providesTags: ["Member"],
    }),
    directoryTeams: build.infiniteQuery<
      Page<DirectoryTeam>,
      string | undefined,
      number
    >({
      infiniteQueryOptions: directoryPages,
      query: ({ pageParam, queryArg: teamId }) => ({
        url: "/directory/teams",
        params: { teamId, page: pageParam, pageSize: 40 },
      }),
      providesTags: ["Member", "Team"],
    }),
    users: build.query<User[], void>({
      query: () => ({ url: "/users" }),
      providesTags: ["Member"],
    }),
    myTeams: build.query<Team[], void>({
      query: () => ({ url: "/me/teams" }),
      providesTags: ["Team", "Member"],
    }),
    teams: build.query<Team[], void>({
      query: () => ({ url: "/teams" }),
      providesTags: ["Team"],
    }),
    roster: build.query<
      { userId: string; teamId: string; jobTitle: string | null }[],
      string
    >({
      query: (teamId) => ({ url: "/teams/" + teamId + "/members" }),
      providesTags: ["Team", "Member"],
    }),
    members: build.query<(Member & { teamIds: string[] })[], string>({
      query: (url) => ({ url: url + "/members" }),
      providesTags: ["Member"],
    }),
    assignees: build.query<Person[], string>({
      query: (url) => ({ url: url + "/members" }),
      providesTags: ["Member"],
    }),
    impact: build.query<{ assignedCount: number }, string>({
      query: (url) => ({ url: url + "/impact" }),
      providesTags: ["Task"],
    }),
    audit: build.query<Page<Audit>, RequestOptions>({
      query: (q) => q,
      providesTags: ["Audit"],
    }),
    manage: build.mutation<unknown, RequestOptions>({
      query: (q) => q,
      invalidatesTags: [
        "Member",
        "Project",
        "Team",
        "Audit",
        "Task",
        "Sprint",
        "Report",
      ],
    }),
  }),
});
