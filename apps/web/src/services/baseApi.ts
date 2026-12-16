import { createApi } from "@reduxjs/toolkit/query/react";
import type { Health } from "@colen/shared";
import { axiosBaseQuery } from "@/axios/axios";
export const baseApi = createApi({
  reducerPath: "api",
  baseQuery: axiosBaseQuery,
  tagTypes: [
    "Session",
    "Project",
    "Team",
    "Member",
    "Task",
    "Sprint",
    "Report",
    "Audit",
  ],
  endpoints: (builder) => ({
    health: builder.query<Health, void>({ query: () => ({ url: "/health" }) }),
  }),
});
