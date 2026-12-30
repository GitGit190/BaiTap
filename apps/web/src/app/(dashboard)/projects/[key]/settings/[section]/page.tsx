"use client";
import { Workspace } from "@/layouts/Workspace";
import { Members, Activity, ProjectTeams } from "@/features/projects/Settings";
import { ConfigurationEditor } from "@/features/configuration/ConfigurationEditor";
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
          : section === "configuration"
            ? ConfigurationEditor
            : null;
  if (!Panel) notFound();
  return (
    <Workspace>
      {(scope) =>
        scope.project &&
        (section === "activity"
          ? scope.project.permissions.includes("VIEW_AUDIT")
          : !scope.project.archivedAt &&
            (section === "teams" || section === "configuration"
              ? scope.admin
              : scope.project.permissions.includes("MANAGE_PERMISSIONS"))) ? (
          <Panel {...scope} project={scope.project} />
        ) : null
      }
    </Workspace>
  );
}
