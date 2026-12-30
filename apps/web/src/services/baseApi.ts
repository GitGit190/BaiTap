import { createApi } from "@reduxjs/toolkit/query/react";
import type { Health } from "@colen/shared";
import { axiosBaseQuery } from "@/axios/axios";
export const baseApi = createApi({
  reducerPath: "api",
  baseQuery: async (arg, api, extra) => {
    const result = await axiosBaseQuery(arg, api, extra);
    if (
      result.error &&
      [401, 403, 404].includes(result.error.status) &&
      !arg.url.startsWith("/auth/")
    ) {
      api.dispatch({ type: "api/invalidateTags", payload: ["Session"] });
    }
    return result;
  },
  refetchOnFocus: true,
  refetchOnReconnect: true,
  tagTypes: [
    "Session",
    "Project",
    "Team",
    "Member",
    "Task",
    "Sprint",
    "Report",
    "Audit",
    "Configuration",
  ],
  endpoints: (builder) => ({
    health: builder.query<Health, void>({ query: () => ({ url: "/health" }) }),
  }),
});
