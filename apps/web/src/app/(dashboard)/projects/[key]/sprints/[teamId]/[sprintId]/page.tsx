"use client";
import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Workspace } from "@/layouts/Workspace";
import { SprintDetail } from "@/features/sprints/SprintDetail";

export default function Page() {
  const { teamId, sprintId } = useParams<{
    teamId: string;
    sprintId: string;
  }>();
  const t = useTranslations("projects");
  return (
    <Workspace>
      {(scope) => {
        const pair = scope.project?.teams.find(
          (team) => team.teamId === teamId,
        );
        if (
          !scope.project ||
          !pair ||
          !scope.project.permissions.includes("VIEW_TASK") ||
          !scope.project.permissions.includes("VIEW_SPRINT")
        )
          return t("noAccess");
        return (
          <SprintDetail
            key={sprintId}
            {...scope}
            project={scope.project}
            pair={pair}
            projectTeamApiPath={scope.projectApiPath + "/teams/" + pair.teamId}
            sprintId={sprintId}
          />
        );
      }}
    </Workspace>
  );
}
