import type { Attachment, TaskRecord } from "@colen/shared";
import type { Db } from "../../database/schema";

type StoredAttachment = NonNullable<Db["attachments"]>[number];

const UNATTACHED_LIFETIME_MS = 24 * 60 * 60 * 1000;

export const publicAttachment = ({ id, name, size }: StoredAttachment): Attachment => ({
  id,
  name,
  size,
});

/** Lists the files the task currently refers to. Replaced files stay out. */
export function taskAttachments(db: Db, task: TaskRecord): Attachment[] {
  const used = new Set(Object.values(task.configured?.values ?? {}).flat());
  return (db.attachments ?? [])
    .filter((file) => file.taskId === task.id && used.has(file.id))
    .map(publicAttachment);
}

/** Forgets uploads that never reached a task and returns their IDs. */
export function dropExpiredUploads(db: Db, now: string): string[] {
  const limit = Date.parse(now) - UNATTACHED_LIFETIME_MS;
  const expired = new Set(
    (db.attachments ?? [])
      .filter((file) => !file.taskId && Date.parse(file.createdAt) < limit)
      .map((file) => file.id),
  );
  if (expired.size)
    db.attachments = db.attachments?.filter((file) => !expired.has(file.id));
  return [...expired];
}
