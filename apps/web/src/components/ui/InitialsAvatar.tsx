import { Avatar } from "radix-ui";

export function InitialsAvatar({
  name,
  size = 26,
}: {
  name?: string;
  size?: number;
}) {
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
      style={{ width: size, height: size }}
      className={`grid size-[26px] shrink-0 place-items-center whitespace-nowrap rounded-full text-xs font-semibold ${
        name
          ? "bg-surface-selected text-accent-strong"
          : "bg-status-todo-surface text-status-todo-text"
      }`}
    >
      <Avatar.Fallback>{initials || "—"}</Avatar.Fallback>
    </Avatar.Root>
  );
}
