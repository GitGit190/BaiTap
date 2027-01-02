import { z } from "zod";
import { avatarIdSchema } from "./avatars";
import { configuredTaskSchema, priorities, type ConfigTaskType } from "./task-configuration";

export const id = z.uuid();
export const timestamp = z.iso.datetime();
export const text = z.string().trim().min(1);
export const loginSchema = z.strictObject({
  email: z.email().toLowerCase(),
  password: z.string().min(1).max(256),
});
export const role = z.enum(["ADMIN", "MEMBER"]);
export const teamType = z.enum(["FUNCTIONAL", "CROSS_FUNCTIONAL"]);
export const priority = z.enum(priorities);
export const status = z.enum(["TODO", "IN_PROGRESS", "IN_REVIEW", "DONE"]);
export const sprintState = z.enum(["PLANNED", "ACTIVE", "COMPLETED"]);
export const permission = z.enum([
  "MANAGE_PERMISSIONS",
  "VIEW_TASK",
  "CREATE_TASK",
  "EDIT_TASK",
  "CHANGE_STATUS",
  "ASSIGN_TASK",
  "MOVE_TASK",
  "DELETE_TASK",
  "RESTORE_TASK",
  "ADD_COMMENT",
  "DELETE_OTHER_COMMENT",
  "VIEW_SPRINT",
  "MANAGE_SPRINT_TASKS",
  "VIEW_REPORT",
  "VIEW_AUDIT",
]);
export type Permission = z.infer<typeof permission>;
export const preset = z.enum(["BASE_MEMBER", "MANAGER"]);
export const presets: Record<z.infer<typeof preset>, Permission[]> = {
  BASE_MEMBER: [
    "VIEW_TASK",
    "CREATE_TASK",
    "EDIT_TASK",
    "CHANGE_STATUS",
    "ASSIGN_TASK",
    "ADD_COMMENT",
    "VIEW_SPRINT",
    "VIEW_REPORT",
  ],
  MANAGER: [...permission.options],
};
export const userSchema = z.strictObject({
  id,
  email: z.email(),
  displayName: text,
  role,
  disabledAt: timestamp.nullable(),
});
export const TEAM_DESCRIPTION_MAX_LENGTH = 500;
export const teamSchema = z.strictObject({
  id,
  name: text,
  type: teamType,
  avatarId: avatarIdSchema,
  description: z
    .string()
    .max(TEAM_DESCRIPTION_MAX_LENGTH)
    .nullable()
    .optional(),
});
export const projectSchema = z.strictObject({
  id,
  key: z.string().regex(/^[A-Z][A-Z0-9]*$/),
  name: text,
  avatarId: avatarIdSchema,
  description: z.string().nullable(),
  archivedAt: timestamp.nullable(),
});
export const projectTeamSchema = z.strictObject({
  id,
  projectId: id,
  teamId: id,
});
export const projectMemberSchema = z.strictObject({
  projectId: id,
  userId: id,
  preset,
  permissions: z.array(permission),
  version: z.int().positive(),
});
export const taskFields = z.strictObject({
  title: text.max(255),
  description: z.string().nullable().optional(),
  dueDate: z.iso.date().nullable().optional(),
  priority: priority.optional(),
  assigneeId: id.nullable().optional(),
  sprintId: id.nullable().optional(),
});
export const taskSchema = taskFields.required().extend({
  id,
  code: text,
  projectTeamId: id,
  status,
  reporterId: id,
  createdAt: timestamp,
  updatedAt: timestamp,
  deletedAt: timestamp.nullable(),
  deletedBy: id.nullable(),
  version: z.int().positive(),
  configured: configuredTaskSchema.optional(),
});
export const ATTACHMENT_MAX_BYTES = 10 * 1024 * 1024;
/** Uploaded files stay unattached until a task is saved with them. */
export const attachmentSchema = z.strictObject({
  id,
  projectId: id,
  taskId: id.nullable(),
  uploaderId: id,
  name: text.max(255),
  size: z.int().nonnegative(),
  createdAt: timestamp,
});
export type Attachment = Pick<
  z.infer<typeof attachmentSchema>,
  "id" | "name" | "size"
>;
export const sprintSchema = z.strictObject({
  id,
  projectTeamId: id,
  name: text,
  state: sprintState,
  plannedStart: z.iso.date(),
  plannedEnd: z.iso.date(),
  startedAt: timestamp.nullable(),
  completedAt: timestamp.nullable(),
  position: z.int().nonnegative(),
  version: z.int().positive(),
});
export type User = z.infer<typeof userSchema>;
export type Person = Pick<User, "id" | "displayName">;
export type Team = z.infer<typeof teamSchema>;
export type ProjectTeam = z.infer<typeof projectTeamSchema> &
  Pick<Team, "name" | "type" | "avatarId">;
export type Project = z.infer<typeof projectSchema> & {
  teams: ProjectTeam[];
  permissions: Permission[];
};
export type SessionProfile = { user: User; projects: Project[] };
export type Sprint = z.infer<typeof sprintSchema>;
export type TaskRecord = z.infer<typeof taskSchema>;
export type TaskCard = Omit<
  TaskRecord,
  | "reporterId"
  | "description"
  | "deletedBy"
  | "createdAt"
  | "updatedAt"
  | "sprintId"
> & {
  teamId: string;
  assignee?: Person | null;
  sprintId?: string | null;
  configurationType?: Pick<ConfigTaskType, "id" | "name" | "icon" | "color">;
  configurationStatus?: { id: string; name: string; color: string; category: "todo" | "progress" | "done" };
  configurationTransitions?: { id: string; to: string; name: string; status: TaskRecord["status"]; requiredFieldIds: string[] }[];
};
export type Task = TaskCard & {
  description: string | null;
  reporter: Person;
  assignee: Person | null;
  createdAt: string;
  updatedAt: string;
};
export type Page<T> = {
  items: T[];
  meta: { page: number; pageSize: number; total: number; totalPages: number };
};
export type Report = {
  sprintId: string;
  state: Sprint["state"];
  timeZone: "Asia/Ho_Chi_Minh";
  asOf: string;
  progress: { done: number; total: number; percent: number };
  daily: { date: string; done: number }[];
};
