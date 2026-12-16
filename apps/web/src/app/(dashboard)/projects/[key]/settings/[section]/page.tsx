"use client";
import { Workspace } from "@/layouts/Workspace";
import { Members, Activity, ProjectTeams } from "@/features/projects/Settings";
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
        scope.project && (section !== "teams" || scope.admin) ? (
          <Panel {...scope} project={scope.project} />
        ) : null
      }
    </Workspace>
  );
}
