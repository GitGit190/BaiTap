import { baseApi } from "./baseApi";
import type { SessionProfile, User, loginSchema } from "@colen/shared";
import type { z } from "zod";
export const authApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    me: build.query<SessionProfile, void>({
      query: () => ({ url: "/auth/me" }),
      providesTags: ["Session", "Project", "Member"],
    }),
    login: build.mutation<User, z.infer<typeof loginSchema>>({
      query: (data) => ({ url: "/auth/login", method: "POST", data }),
      invalidatesTags: (_, err) => (err ? [] : ["Session"]),
    }),
    logout: build.mutation<null, void>({
      query: () => ({ url: "/auth/logout", method: "POST" }),
    }),
  }),
});
