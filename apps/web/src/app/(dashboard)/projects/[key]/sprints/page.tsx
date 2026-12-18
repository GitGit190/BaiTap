"use client";
import { useTranslations } from "next-intl";
import { Workspace } from "@/layouts/Workspace";
import { ProjectSprints } from "@/features/sprints/Planning";

export default function Page() {
  const t = useTranslations("projects");
  return (
    <Workspace>
      {(scope) =>
        scope.admin && scope.project ? (
          <ProjectSprints
            key={scope.project.id}
            {...scope}
            project={scope.project}
          />
        ) : (
          t("noAccess")
        )
      }
    </Workspace>
  );
}
