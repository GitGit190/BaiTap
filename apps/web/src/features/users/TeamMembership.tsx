"use client";

import { useTranslations } from "next-intl";
import type { AvatarId, MembershipTarget, Team } from "@colen/shared";
import { EntityAvatar } from "@/components/shared/EntityAvatar";
import { MembershipMenu, MembershipRole } from "./MembershipMenu";
import styles from "./user-detail.module.css";

export function TeamMembership({
  team,
  userId,
  admin,
  editing,
  edit,
  finish,
  remove,
}: {
  team: {
    id: string;
    name: string;
    avatarId: AvatarId;
    type: Team["type"];
    jobTitle: string | null;
  };
  userId: string;
  admin: boolean;
  editing: boolean;
  edit: () => void;
  finish: () => void;
  remove: (target: MembershipTarget, name: string) => void;
}) {
  const t = useTranslations("projects");
  const target = { kind: "team", id: team.id } as const;
  return (
    <div className={styles.membershipRow}>
      <div className={styles.teamMembership}>
        <EntityAvatar
          avatarId={team.avatarId}
          name={team.name}
          url={`/teams/${team.id}`}
          canEdit={admin}
          size={24}
        />
        <div className={styles.teamText}>
          <strong className={styles.teamName} title={team.name}>
            {team.name}
          </strong>
          {editing ? (
            <MembershipRole
              teamId={team.id}
              userId={userId}
              value={team.jobTitle}
              editing
              finish={finish}
            />
          ) : (
            <p className={styles.teamRole}>
              {t(team.type === "FUNCTIONAL" ? "functional" : "cross")}
              {team.jobTitle && ` · ${team.jobTitle}`}
            </p>
          )}
        </div>
      </div>
      {admin && (
        <MembershipMenu
          target={target}
          onRemove={() => remove(target, team.name)}
          onEdit={team.type === "CROSS_FUNCTIONAL" ? edit : undefined}
        />
      )}
    </div>
  );
}
