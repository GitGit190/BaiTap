"use client";
import { Suspense } from "react";
import { Workspace } from "@/layouts/Workspace";
import { TaskList } from "@/features/tasks/TaskList";
import { useTranslations } from "next-intl";
export default function Page() {
  const t = useTranslations("projects");
  return (
    <Workspace>
      {(s) =>
        s.project?.permissions.includes("VIEW_TASK") ? (
          <Suspense>
            <TaskList {...s} project={s.project} />
          </Suspense>
        ) : (
          t("noAccess")
        )
      }
    </Workspace>
  );
}
