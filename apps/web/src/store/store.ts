import { configureStore } from "@reduxjs/toolkit";
import { baseApi } from "@/services/baseApi";
import { changes } from "@/features/tasks/changes";
export const makeStore = () =>
  configureStore({
    reducer: {
      [baseApi.reducerPath]: baseApi.reducer,
      changes: changes.reducer,
    },
    middleware: (getDefault) => getDefault().concat(baseApi.middleware),
  });
export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore["getState"]>;
