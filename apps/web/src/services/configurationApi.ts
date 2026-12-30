import type { TaskConfiguration, ConfigTaskType } from "@colen/shared";
import { baseApi } from "./baseApi";

export type ConfigurationDraft = {
  version: number;
  revision: number | null;
  config: TaskConfiguration;
  hasDraft: boolean;
};
export const configurationApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    configuration: build.query<
      { revision: number | null; config: TaskConfiguration | null },
      string
    >({
      query: (path) => ({ url: path + "/configuration" }),
      providesTags: ["Configuration"],
    }),
    configurationDraft: build.query<ConfigurationDraft, string>({
      query: (path) => ({ url: path + "/configuration/draft" }),
      providesTags: ["Configuration"],
    }),
    configurationImpact: build.query<
      {
        issues: string[];
        taskCount: number;
        missingTypes: string[];
        missingStatuses: string[];
      },
      string
    >({
      query: (path) => ({ url: path + "/configuration/impact" }),
      providesTags: ["Configuration"],
    }),
    taskConfiguration: build.query<
      {
        config: TaskConfiguration;
        type: ConfigTaskType;
        projectId: string;
      } | null,
      string
    >({
      query: (id) => ({ url: "/tasks/" + id + "/configuration" }),
      providesTags: ["Task", "Configuration"],
    }),
    configurationHistory: build.query<
      {
        kind: "field" | "status" | "configuration";
        key: string;
        before: unknown;
        after: unknown;
        at: string;
        actor: string;
      }[],
      string
    >({
      query: (id) => ({ url: "/tasks/" + id + "/configuration-history" }),
      providesTags: ["Task"],
    }),
    saveConfiguration: build.mutation<
      ConfigurationDraft,
      { path: string; version: number; config: TaskConfiguration }
    >({
      query: ({ path, version, config }) => ({
        url: path + "/configuration/draft",
        method: "PUT",
        version,
        data: config,
      }),
      invalidatesTags: ["Configuration"],
    }),
    publishConfiguration: build.mutation<
      unknown,
      {
        path: string;
        version: number;
        types: Record<string, string>;
        statuses: Record<string, string>;
      }
    >({
      query: ({ path, version, types, statuses }) => ({
        url: path + "/configuration/publish",
        method: "POST",
        version,
        data: { types, statuses },
      }),
      invalidatesTags: ["Configuration", "Task", "Report", "Audit"],
    }),
  }),
});
