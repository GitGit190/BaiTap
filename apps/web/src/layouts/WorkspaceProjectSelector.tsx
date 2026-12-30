"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Popover } from "radix-ui";
import {
  CheckIcon,
  ChevronDownIcon,
  MagnifyingGlassIcon,
} from "@radix-ui/react-icons";
import { useTranslations } from "next-intl";
import type { Project, SessionProfile } from "@colen/shared";
import ColenMark from "@/assets/icons/ColenMark.svg";
import { SystemAvatar } from "@/components/shared/SystemAvatar";

const pageSize = 40;

export function WorkspaceProjectSelector({
  profile,
  project,
}: {
  profile: SessionProfile;
  project?: Project;
}) {
  const t = useTranslations("projects");
  const c = useTranslations("common");
  const admin = profile.user.role === "ADMIN";
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [visibleCount, setVisibleCount] = useState(pageSize);
  const pinned = useRef(false);
  const keyboardOpened = useRef(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const searchRef = useRef<HTMLInputElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const projects = useMemo(() => {
    const term = query.trim().toLocaleLowerCase();
    return term
      ? profile.projects.filter((item) =>
          `${item.name} ${item.key}`.toLocaleLowerCase().includes(term),
        )
      : profile.projects;
  }, [profile.projects, query]);

  function cancelClose() {
    clearTimeout(closeTimer.current);
  }

  function changeOpen(next: boolean) {
    cancelClose();
    setOpen(next);
    if (!next) {
      pinned.current = false;
      setQuery("");
      setVisibleCount(pageSize);
    }
  }

  function enter(event: React.PointerEvent) {
    if (event.pointerType !== "mouse") return;
    cancelClose();
    setOpen(true);
  }

  function leave(event: React.PointerEvent) {
    if (event.pointerType !== "mouse" || pinned.current) return;
    cancelClose();
    closeTimer.current = setTimeout(() => changeOpen(false), 180);
  }

  useEffect(() => () => clearTimeout(closeTimer.current), []);

  return (
    <Popover.Root open={open} onOpenChange={changeOpen}>
      <Popover.Trigger asChild>
        <button
          type="button"
          className="workspace-selector"
          onPointerEnter={enter}
          onPointerLeave={leave}
          onClick={(event) => {
            event.preventDefault();
            pinned.current = true;
            changeOpen(true);
            keyboardOpened.current = event.detail === 0;
            if (keyboardOpened.current) {
              requestAnimationFrame(() => {
                (
                  searchRef.current ?? contentRef.current?.querySelector("a")
                )?.focus();
              });
            }
          }}
        >
          <ColenMark width={28} height={28} aria-hidden />
          <span>{c("workspaceName")}</span>
          <ChevronDownIcon aria-hidden />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          ref={contentRef}
          className="workspace-project-popover"
          aria-label={t("projects")}
          side="bottom"
          align="start"
          sideOffset={4}
          collisionPadding={8}
          onPointerEnter={enter}
          onPointerLeave={leave}
          onFocusCapture={() => {
            pinned.current = true;
            cancelClose();
          }}
          onOpenAutoFocus={(event) => event.preventDefault()}
          onCloseAutoFocus={(event) => {
            if (!keyboardOpened.current) event.preventDefault();
            keyboardOpened.current = false;
          }}
        >
          {admin && (
            <div className="workspace-project-search">
              <MagnifyingGlassIcon aria-hidden />
              <input
                ref={searchRef}
                type="search"
                aria-label={t("searchProjects")}
                placeholder={t("searchProjects")}
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setVisibleCount(pageSize);
                }}
              />
            </div>
          )}
          <div
            className="workspace-project-list"
            onScroll={(event) => {
              const list = event.currentTarget;
              if (list.scrollHeight - list.scrollTop - list.clientHeight < 80) {
                setVisibleCount((count) =>
                  Math.min(count + pageSize, projects.length),
                );
              }
            }}
          >
            {projects.slice(0, visibleCount).map((item) => (
              <Link
                key={item.id}
                href={`/projects/${item.key}/list`}
                prefetch={false}
                className="workspace-project-option"
                aria-current={project?.id === item.id ? "true" : undefined}
                onClick={() => changeOpen(false)}
              >
                <SystemAvatar avatarId={item.avatarId} size={24} />
                <span>{item.name}</span>
                {project?.id === item.id && <CheckIcon aria-hidden />}
              </Link>
            ))}
            {!projects.length && (
              <p className="workspace-project-empty">{c("empty")}</p>
            )}
            {visibleCount < projects.length && (
              <button
                type="button"
                className="workspace-project-option"
                onClick={() => setVisibleCount((count) => count + pageSize)}
              >
                {c("loadMore")}
              </button>
            )}
          </div>
          <Link
            href="/projects"
            prefetch={false}
            className="workspace-project-directory"
            onClick={() => changeOpen(false)}
          >
            {t("projects")}
          </Link>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
