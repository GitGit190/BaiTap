import type { ComponentType, ReactNode } from "react";

export function EmptyState({
  icon: Icon,
  children,
}: {
  icon: ComponentType<{ width?: number; height?: number }>;
  children: ReactNode;
}) {
  return (
    <div className="empty grid justify-items-center gap-3">
      <span
        aria-hidden
        className="grid size-10 place-items-center rounded-full bg-surface-hover"
      >
        <Icon width={18} height={18} />
      </span>
      <p>{children}</p>
    </div>
  );
}
