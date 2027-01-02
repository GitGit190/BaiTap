import type { Attachment } from "@colen/shared";
import { baseApi } from "./baseApi";

export const attachmentUrl = (id: string) => "/api/v1/attachments/" + id;

export const attachmentsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    taskAttachments: build.query<Attachment[], string>({
      query: (taskId) => ({ url: "/tasks/" + taskId + "/attachments" }),
      providesTags: ["Task"],
    }),
    uploadAttachment: build.mutation<Attachment, { path: string; file: File }>({
      query: ({ path, file }) => ({
        url: path + "/attachments",
        method: "POST",
        data: file,
        headers: {
          "Content-Type": "application/octet-stream",
          "X-File-Name": encodeURIComponent(file.name),
        },
      }),
    }),
  }),
});
