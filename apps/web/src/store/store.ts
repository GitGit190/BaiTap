import type { SessionProfile } from "@colen/shared";
import { authApi } from "@/services/authApi";
import { configureStore, createListenerMiddleware } from "@reduxjs/toolkit";
import { baseApi } from "@/services/baseApi";
import { changes } from "@/features/tasks/changes";
function accessChanged(old: SessionProfile, next: SessionProfile) {
  if (old.user.id !== next.user.id || old.user.role !== next.user.role)
    return true;
  return old.projects.some((previous) => {
    const current = next.projects.find((p) => p.id === previous.id);
    if (!current) return true;
    return (
      previous.permissions.some((key) => !current.permissions.includes(key)) ||
      previous.teams.some(
        (team) => !current.teams.some((nextTeam) => nextTeam.id === team.id),
      )
    );
  });
}

export const makeStore = () => {
  const listener = createListenerMiddleware();
  listener.startListening({
    matcher: authApi.endpoints.me.matchFulfilled,
    effect(action, api) {
      const state = api.getOriginalState() as {
        api: ReturnType<typeof baseApi.reducer>;
      };
      const old = authApi.endpoints.me.select()(state).data;
      if (old && accessChanged(old, action.payload)) {
        for (const query of api.dispatch(baseApi.util.getRunningQueriesThunk()))
          query.abort();
        api.dispatch(baseApi.util.resetApiState());
      }
    },
  });
  
  return configureStore({
    reducer: {
      [baseApi.reducerPath]: baseApi.reducer,
      changes: changes.reducer,
    },
    middleware: (getDefault) =>
      getDefault().prepend(listener.middleware).concat(baseApi.middleware),
  });
};
export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore["getState"]>;
