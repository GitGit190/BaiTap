import { Avatar } from "radix-ui";

export function InitialsAvatar({ name }: { name?: string }) {
  const initials = name
    ?.trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0])
    .join("")
    .toLocaleUpperCase();

  return (
    <Avatar.Root
      aria-hidden="true"
      className={`grid size-7 shrink-0 place-items-center rounded-full text-xs font-semibold ${
        name
          ? "bg-(--surface-selected) text-(--accent-strong)"
          : "bg-(--status-todo-surface) text-(--status-todo-text)"
      }`}
    >
      <Avatar.Fallback>{initials || "—"}</Avatar.Fallback>
    </Avatar.Root>
  );
}
