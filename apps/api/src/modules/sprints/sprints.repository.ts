import type { Db } from "../../database/schema";

export const completedSprintIds = (db: Db) =>
  new Set(
    db.sprints
      .filter((sprint) => sprint.state === "COMPLETED")
      .map((sprint) => sprint.id),
  );
