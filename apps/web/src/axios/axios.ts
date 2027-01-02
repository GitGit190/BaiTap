import axios from "axios";
import type { BaseQueryFn } from "@reduxjs/toolkit/query";
import type { ApiError } from "@colen/shared";

const http = axios.create({ baseURL: "/api/v1", timeout: 15000 });
export type RequestOptions = {
  url: string;
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  data?: unknown;
  params?: object;
  version?: number;
  headers?: Record<string, string>;
};
export const axiosBaseQuery: BaseQueryFn<
  RequestOptions,
  unknown,
  ApiError["error"] & { status: number }
> = async ({ version, headers, ...options }, { signal }) => {
  try {
    const result = await http.request({
      ...options,
      signal,
      headers: {
        ...headers,
        ...(version === undefined ? {} : { "If-Match": '"' + version + '"' }),
      },
    });
    return { data: result.data ?? null };
  } catch (error) {
    const response = axios.isAxiosError<ApiError>(error)
      ? error.response
      : undefined;
    return {
      error: {
        code: "NETWORK_ERROR",
        requestId: "",
        ...response?.data?.error,
        status: response?.status ?? 0,
      },
    };
  }
};
