"use client";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { ResolvedSidebarItem } from "./sidebar.config";

export function ProjectNavigator({
  items,
  activePath,
  label,
}: {
  items: ResolvedSidebarItem[];
  activePath: string;
  label: string;
}) {
  const t = useTranslations("projects");
  return (
    <nav className="project-navigator" aria-label={label}>
      <div className="project-navigator-items">
        {items.map(({ labelKey, href, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            aria-current={
              activePath === href || activePath.startsWith(`${href}/`)
                ? "page"
                : undefined
            }
          >
            <Icon width={16} height={16} aria-hidden />
            <span>{t(labelKey)}</span>
          </Link>
        ))}
      </div>
    </nav>
  );
}
