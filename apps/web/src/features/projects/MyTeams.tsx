import Link from "next/link";
import { useTranslations } from "next-intl";
import { QueryState } from "@/components/ui/QueryState";
import type { Scope } from "@/layouts/Workspace";
import { projectsApi } from "@/services/projectsApi";
import { SystemAvatar } from "@/components/shared/SystemAvatar";

export function MyTeams({ profile }: Scope) {
  const query = projectsApi.useMyTeamsQuery();
  const t = useTranslations("projects"),
    c = useTranslations("common");
  if (!query.currentData || query.error) return <QueryState query={query} />;
  if (!query.currentData.length) return <p className="empty">{c("empty")}</p>;
  return (
    <div className="panel rows">
      {query.currentData.map((team) => (
        <div className="row" key={team.id}>
          <div className="grow">
            <strong className="inline-flex items-center gap-2">
              <SystemAvatar avatarId={team.avatarId} size={32} />
              {team.name}
            </strong>
            <p className="subtle">
              {t(team.type === "FUNCTIONAL" ? "functional" : "cross")}
            </p>
          </div>
          {profile.projects
            .filter(
              (project) =>
                project.permissions.includes("VIEW_TASK") &&
                project.teams.some((pair) => pair.teamId === team.id),
            )
            .map((project) => (
              <Link
                className="secondary"
                key={project.id}
                href={
                  "/projects/" + project.key + "/teams/" + team.id + "/board"
                }
              >
                <SystemAvatar avatarId={project.avatarId} size={24} />
                {project.name}
              </Link>
            ))}
        </div>
      ))}
    </div>
  );
}
