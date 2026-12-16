import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { TaskCard, Sprint } from "@colen/shared";
type Change = { requestId: string; status: TaskCard["status"] };
type Pending = Record<string, Change | undefined>;
export const changes = createSlice({
  name: "changes",
  initialState: {} as Pending,
  reducers: {
    begin(
      state,
      { payload: { id, ...change } }: PayloadAction<Change & { id: string }>,
    ) {
      state[id] = change;
    },
    finish(
      state,
      {
        payload: { id, requestId },
      }: PayloadAction<{ id: string; requestId: string }>,
    ) {
      if (state[id]?.requestId === requestId) delete state[id];
    },
  },
  extraReducers: (builder) => {
    builder.addCase("api/resetApiState", () => ({}));
  },
});
export function visibleStatus(
  task: Pick<TaskCard, "id" | "status">,
  pending: Pending,
) {
  return pending[task.id]?.status ?? task.status;
}
export function distance(
  sprints: Pick<Sprint, "id" | "position" | "state">[],
  id?: string | null,
) {
  if (!id || !sprints.some((s) => s.state === "ACTIVE")) return 0;
  return (
    sprints
      .filter((s) => s.state === "PLANNED")
      .sort((a, b) => a.position - b.position)
      .findIndex((s) => s.id === id) + 1
  );
}
