import type { TaskConfiguration, TaskForm } from "@colen/shared";
import { baseApi } from "./baseApi";

export type ConfigurationDraft = {
  version: number;
  revision: number | null;
  config: TaskConfiguration;
  hasDraft: boolean;
  usedTypeIds: string[];
  usedFieldIds: string[];
};
export type ConfigurationTarget = {
  kind: "type" | "form" | "field" | "status";
  id: string;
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
      providesTags: ["Configuration", "Task"],
    }),
    configurationImpact: build.query<
      {
        issues: string[];
        taskCount: number;
        missingTypes: string[];
        missingStatuses: string[];
        strandedCount: number;
        strandedTasks: { id: string; code: string; title: string }[];
      },
      string
    >({
      query: (path) => ({ url: path + "/configuration/impact" }),
      providesTags: ["Configuration"],
    }),
    configurationTargetImpact: build.query<
      {
        taskCount: number;
        tasks: { id: string; code: string; title: string }[];
        forms: { formId: string; name: string }[];
      },
      { path: string; target: ConfigurationTarget }
    >({
      query: ({ path, target }) => ({
        url: path + "/configuration/impact/target",
        params: target,
      }),
      providesTags: ["Configuration", "Task"],
    }),
    taskConfiguration: build.query<
      {
        config: TaskConfiguration;
        form: TaskForm;
        projectId: string;
        canAssign: boolean;
      } | null,
      string
    >({
      query: (id) => ({ url: "/tasks/" + id + "/configuration" }),
      providesTags: ["Task", "Configuration"],
    }),
    configurationHistory: build.query<
      {
        kind: "field" | "status" | "configuration";
        change: { attribute: string; before: unknown; after: unknown };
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
    discardConfiguration: build.mutation<
      ConfigurationDraft,
      { path: string; version: number }
    >({
      query: ({ path, version }) => ({
        url: path + "/configuration/draft",
        method: "DELETE",
        version,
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
