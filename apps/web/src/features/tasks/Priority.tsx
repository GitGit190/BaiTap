import {
  ChevronUpIcon,
  ChevronDownIcon,
  DoubleArrowDownIcon,
  DoubleArrowUpIcon,
} from "@radix-ui/react-icons";
import type { TaskCard } from "@colen/shared";
import { useTranslations } from "next-intl";
import EqualIcon from "@/assets/icons/Equal.svg";
const icons = {
  HIGHEST: DoubleArrowUpIcon,
  HIGH: ChevronUpIcon,
  MEDIUM: EqualIcon,
  LOW: ChevronDownIcon,
  LOWEST: DoubleArrowDownIcon,
};
export function PriorityIcon({ value }: { value: TaskCard["priority"] }) {
  const Icon = icons[value];
  return <Icon width={16} height={16} className={value} aria-hidden />;
}

export function Priority({ value }: { value: TaskCard["priority"] }) {
  const t = useTranslations("tasks");
  const Icon = icons[value];
  return (
    <span className={"priority " + value}>
      <Icon width={16} height={16} aria-hidden />
      {t(value)}
    </span>
  );
}
