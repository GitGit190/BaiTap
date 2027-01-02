import type { ReactNode } from "react";
import { ArchiveIcon, Pencil1Icon } from "@radix-ui/react-icons";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { Project } from "@colen/shared";
import { EntityAvatar } from "@/components/shared/EntityAvatar";
import { ProjectTeamBadges } from "./ProjectTeamBadges";
import styles from "./projects.module.css";

export function ProjectCard({
  project,
  href,
  admin,
  overview,
  onEdit,
  onArchive,
}: {
  project: Project;
  href: string;
  admin: boolean;
  overview: ReactNode;
  onEdit: () => void;
  onArchive: () => void;
}) {
  const t = useTranslations("projects"),
    c = useTranslations("common");
  return (
    <article className="panel project-card">
      <div className={styles.projectCardTopline}>
        <div className={styles.projectCardIdentity}>
          <EntityAvatar
            avatarId={project.avatarId}
            name={project.name}
            url={`/projects/${project.id}`}
            canEdit={admin && !project.archivedAt}
          />
          <h2>
            <Link href={href + "/list"}>{project.name}</Link>
          </h2>
          <span className="project-code shrink-0">{project.key}</span>
        </div>
        <div className={styles.projectCardControls}>
          {admin && !project.archivedAt && (
            <div className={styles.projectCardActions}>
              <button
                className="icon-button"
                aria-label={c("edit")}
                onClick={onEdit}
              >
                <Pencil1Icon />
              </button>
              <button
                className="icon-button"
                aria-label={t("archive")}
                onClick={onArchive}
              >
                <ArchiveIcon />
              </button>
            </div>
          )}
          <ProjectTeamBadges teams={project.teams} />
        </div>
      </div>
      {project.description && <p className="subtle">{project.description}</p>}
      {overview}
    </article>
  );
}
