"use client";
import {
  CheckCircledIcon,
  ExclamationTriangleIcon,
  FileTextIcon,
  LayersIcon,
} from "@radix-ui/react-icons";
import { taskTypeIcons, type ConfigTaskType } from "@colen/shared";
import { Choice } from "@/components/ui/Controls";
import { useConfigurationEditor } from "./ConfigurationProvider";

type IconName = NonNullable<ConfigTaskType["icon"]>;
const icons = {
  task: CheckCircledIcon,
  bug: ExclamationTriangleIcon,
  story: FileTextIcon,
  epic: LayersIcon,
};

export function TaskTypeIcon({
  icon = "task",
  color,
}: {
  icon?: IconName;
  color?: string;
}) {
  const Icon = icons[icon];
  return <Icon aria-hidden style={{ color }} />;
}

export function TaskIconChoice({
  value,
  onChange,
}: {
  value: IconName;
  onChange: (icon: IconName) => void;
}) {
  const { t } = useConfigurationEditor();
  return (
    <Choice
      label={t("taskIcon")}
      externalLabel
      value={value}
      options={taskTypeIcons.map((icon) => ({ value: icon, label: t(icon) }))}
      onChange={(icon) => onChange(icon as IconName)}
    />
  );
}
