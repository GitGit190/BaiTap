"use client";
import { taskTypeIcons, type ConfigTaskType } from "@colen/shared";
import { Pencil1Icon } from "@radix-ui/react-icons";
import { Popover } from "radix-ui";
import { useConfigurationEditor } from "./ConfigurationProvider";
import { IconTooltip } from "./IconTooltip";
import styles from "./configuration.module.css";
import checkCircled from "@/assets/icons/task-types/checkCircled.svg";
import fileText from "@/assets/icons/task-types/fileText.svg";
import layers from "@/assets/icons/task-types/layers.svg";
import clipboard from "@/assets/icons/task-types/clipboard.svg";
import listBullet from "@/assets/icons/task-types/listBullet.svg";
import target from "@/assets/icons/task-types/target.svg";
import lightningBolt from "@/assets/icons/task-types/lightningBolt.svg";
import bookmark from "@/assets/icons/task-types/bookmark.svg";
import reader from "@/assets/icons/task-types/reader.svg";
import stack from "@/assets/icons/task-types/stack.svg";

import bug from "@/assets/icons/task-types/bug.svg";
import plan from "@/assets/icons/task-types/plan.svg";
import rocket from "@/assets/icons/task-types/rocket.svg";
import code from "@/assets/icons/task-types/code.svg";
import gear from "@/assets/icons/task-types/gear.svg";
import activityLog from "@/assets/icons/task-types/activityLog.svg";
import archive from "@/assets/icons/task-types/archive.svg";

export type TaskIconName = (typeof taskTypeIcons)[number];
const icons = {
  checkCircled,
  fileText,
  layers,
  clipboard,
  listBullet,
  target,
  lightningBolt,
  bookmark,
  reader,
  stack,
  bug,
  plan,
  rocket,
  code,
  gear,
  activityLog,
  archive,
};
const legacyIcons: Record<string, TaskIconName> = {
  task: "checkCircled",
  story: "fileText",
  epic: "layers",
};

export function resolveTaskIcon(icon: ConfigTaskType["icon"]): TaskIconName {
  if (!icon) return "checkCircled";
  return icon in icons
    ? (icon as TaskIconName)
    : (legacyIcons[icon] ?? "checkCircled");
}

export function TaskTypeIcon({ icon }: { icon?: ConfigTaskType["icon"] }) {
  const Icon = icons[resolveTaskIcon(icon)];
  return <Icon aria-hidden="true" />;
}

/** Options for choosing a task type with its icon and color. */
export const typeOptions = (types: ConfigTaskType[]) =>
  types.map((type) => ({
    value: type.id,
    label: type.name,
    icon: (
      <span className="inline-flex" style={{ color: type.color }}>
        <TaskTypeIcon icon={type.icon} />
      </span>
    ),
  }));

export function TaskIconPicker({
  icon,
  color,
  onChange,
  onOpenChange,
}: {
  icon?: ConfigTaskType["icon"];
  color?: string;
  onChange: (icon: TaskIconName) => void;
  onOpenChange?: (open: boolean) => void;
}) {
  const { t } = useConfigurationEditor();
  const selected = resolveTaskIcon(icon);
  return (
    <Popover.Root onOpenChange={onOpenChange}>
      <IconTooltip label={t("changeIcon")}>
        <Popover.Trigger asChild>
          <button
            type="button"
            className={styles.iconPicker}
            style={{ color }}
            aria-label={t("changeIcon")}
          >
            <TaskTypeIcon icon={selected} />
            <Pencil1Icon className={styles.editOverlay} aria-hidden="true" />
          </button>
        </Popover.Trigger>
      </IconTooltip>
      <Popover.Portal>
        <Popover.Content
          className={styles.pickerPopover}
          sideOffset={6}
          aria-label={t("taskIcon")}
        >
          <div className={styles.iconGrid}>
            {taskTypeIcons.map((name) => {
              const Icon = icons[name];
              return (
                <IconTooltip key={name} label={t("icon_" + name)}>
                  <Popover.Close asChild>
                    <button
                      type="button"
                      aria-label={t("icon_" + name)}
                      aria-pressed={selected === name}
                      onClick={() => onChange(name)}
                    >
                      <Icon aria-hidden="true" />
                    </button>
                  </Popover.Close>
                </IconTooltip>
              );
            })}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
