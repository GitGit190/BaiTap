"use client";

import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";

export type SkeletonView = "rows" | "projects" | "board" | "reports";

function Block({ className }: { className: string }) {
  return (
    <div
      className={`rounded-(--radius-control) bg-(--border-subtle) ${className}`}
    />
  );
}

function Card() {
  return (
    <div className="grid gap-4 rounded-(--radius-surface) bg-(--surface-raised) p-4">
      <Block className="h-4 w-2/3" />
      <Block className="h-3 w-full" />
      <Block className="h-3 w-1/3" />
    </div>
  );
}

function Content({ view }: { view: SkeletonView }) {
  if (view === "projects")
    return (
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,320px),1fr))] gap-5">
        {[0, 1, 2].map((i) => (
          <Card key={i} />
        ))}
      </div>
    );
  if (view === "board")
    return (
      <div className="grid grid-cols-[repeat(4,minmax(var(--width-lane),1fr))] gap-3 overflow-hidden">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="grid content-start gap-3 rounded-lg bg-(--surface-hover) p-3"
          >
            <Block className="h-4 w-1/2" />
            <Card />
            {i % 2 === 0 && <Card />}
          </div>
        ))}
      </div>
    );
  if (view === "reports")
    return (
      <div className="grid gap-6 rounded-lg bg-(--surface-raised) p-5">
        <Block className="h-3 w-full" />
        <Block className="h-56 w-full" />
      </div>
    );
  return (
    <div className="grid gap-4 rounded-lg bg-(--surface-raised) p-4">
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} className="flex items-center gap-4">
          <Block className="h-4 w-16" />
          <Block className={i % 2 ? "h-4 w-1/3" : "h-4 w-1/2"} />
          <Block className="ml-auto h-6 w-20" />
        </div>
      ))}
    </div>
  );
}

function LoadingStatus({ children }: { children: React.ReactNode }) {
  const t = useTranslations("common");
  return (
    <div
      role="status"
      aria-label={t("loading")}
      className="min-w-0 motion-safe:animate-pulse"
    >
      {children}
    </div>
  );
}

export function ContentSkeleton({ view = "rows" }: { view?: SkeletonView }) {
  return (
    <LoadingStatus>
      <Content view={view} />
    </LoadingStatus>
  );
}

export function RouteSkeleton() {
  const path = usePathname();
  if (path === "/login")
    return (
      <LoadingStatus>
        <div className="entry">
          <header>
            <Block className="h-7 w-28" />
          </header>
          <div className="sign grid gap-6">
            <Block className="h-8 w-1/2" />
            <Block className="h-4 w-3/4" />
            <Block className="h-11 w-full" />
            <Block className="h-11 w-full" />
            <Block className="h-11 w-full" />
          </div>
          <Block className="col-start-2 row-span-2 row-start-1 hidden lg:block" />
        </div>
      </LoadingStatus>
    );
  const section = path.split("/").at(-1);
  const view =
    path === "/" || path === "/projects"
      ? "projects"
      : section === "board" || section === "reports"
        ? section
        : "rows";
  return (
    <LoadingStatus>
      <div className="flex h-(--size-topbar) items-center justify-between bg-(--surface-raised) px-5">
        <Block className="h-6 w-28" />
        <Block className="size-8 rounded-full" />
      </div>
      <div className="flex">
        <div className="hidden w-(--size-navigation) shrink-0 space-y-5 p-5 lg:block">
          <Block className="h-5 w-full" />
          <Block className="h-5 w-2/3" />
          <Block className="h-5 w-3/4" />
        </div>
        <div className="min-w-0 flex-1 space-y-5 p-(--inset-page)">
          <Block className="h-7 w-2/5 max-w-56" />
          <Content view={view} />
        </div>
      </div>
    </LoadingStatus>
  );
}
