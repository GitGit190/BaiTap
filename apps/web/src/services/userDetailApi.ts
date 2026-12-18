import { baseApi } from "./baseApi";
import type {
  CompletionPeriod,
  UserCompletionReport,
  UserDetail,
} from "@colen/shared";

export const userDetailApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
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
