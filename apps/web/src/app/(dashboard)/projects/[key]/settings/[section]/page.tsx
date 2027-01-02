"use client";
import { Workspace } from "@/layouts/Workspace";
import { Activity } from "@/features/projects/Activity";
import { Members } from "@/features/projects/Members";
import { ProjectTeams } from "@/features/projects/ProjectTeams";
import { notFound, useParams } from "next/navigation";
export default function Page() {
  const { section } = useParams();
  const Panel =
    section === "members"
      ? Members
      : section === "teams"
        ? ProjectTeams
        : section === "activity"
          ? Activity
          : null;
  if (!Panel) notFound();
  return (
    <Workspace>
      {(scope) =>
        scope.project &&
        (section === "activity"
          ? scope.project.permissions.includes("VIEW_AUDIT")
          : !scope.project.archivedAt &&
            (section === "teams"
              ? scope.admin
              : scope.project.permissions.includes("MANAGE_PERMISSIONS"))) ? (
          <Panel {...scope} project={scope.project} />
        ) : null
      }
    </Workspace>
  );
}
