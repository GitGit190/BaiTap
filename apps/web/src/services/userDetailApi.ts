import { baseApi } from "./baseApi";
import type {
  CompletionPeriod,
  UserCompletionReport,
  UserDetail,
  MembershipImpact,
  MembershipTarget,
} from "@colen/shared";

export function membershipPath(userId: string, target: MembershipTarget) {
  return `/users/${userId}/${target.kind}-memberships/${target.id}`;
}

export const userDetailApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    membershipImpact: build.query<
      MembershipImpact,
      { userId: string; target: MembershipTarget }
    >({
      query: ({ userId, target }) => ({
        url: membershipPath(userId, target) + "/impact",
      }),
      providesTags: ["Task", "Member", "Team", "Project"],
    }),
    userDetail: build.query<UserDetail, { userId: string; page: number }>({
      query: ({ userId, page }) => ({
        url: `/users/${userId}`,
        params: { page },
      }),
      providesTags: ["Member", "Project", "Team", "Task"],
    }),
    userCompletion: build.query<
      UserCompletionReport,
      {
        userId: string;
        period: CompletionPeriod;
        date?: string;
      }
    >({
      query: ({ userId, ...params }) => ({
        url: `/users/${userId}/completion-report`,
        params,
      }),
      providesTags: ["Task", "Member"],
    }),
  }),
});
