"use client";

import { useId, useState } from "react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import type { MembershipTarget } from "@colen/shared";
import { Modal } from "@/components/ui/Modal";
import { Check } from "@/components/ui/Controls";
import { ContentSkeleton } from "@/components/ui/Skeleton";
import { membershipPath, userDetailApi } from "@/services/userDetailApi";
import { useWrite } from "@/hooks/useWrite";
import styles from "./membership.module.css";

const AssignmentFlow = dynamic(
  () => import("./AssignmentFlow").then((module) => module.AssignmentFlow),
  { ssr: false, loading: () => <ContentSkeleton /> },
);

export function MembershipRemoval({
  userId,
  target,
  name,
  close,
}: {
  userId: string;
  target: MembershipTarget;
  name: string;
  close: () => void;
}) {
  const t = useTranslations("membership");
  const c = useTranslations("common");
  const descriptionId = useId();
  const query = userDetailApi.useMembershipImpactQuery(
    { userId, target },
    { refetchOnMountOrArgChange: true },
  );
  const { write, isLoading } = useWrite();
  const [keepCompleted, setKeepCompleted] = useState(true);
  const [reassignOpen, setReassignOpen] = useState(false);
  const [assignments, setAssignments] = useState<
    Record<string, { userId: string; projectTeamId: string }>
  >({});
  const required = (query.currentData?.tasks ?? []).filter((task) =>
    task.completed ? !keepCompleted : reassignOpen,
  );
  const members = query.currentData?.members ?? [];
  const missingMembers = required.some(
    (task) => !members.some((member) => member.projectId === task.projectId),
  );

  async function remove() {
    if (!query.currentData || query.isFetching || isLoading) return;
    await write(
      {
        url: membershipPath(userId, target) + "/remove",
        method: "POST",
        data: {
          keepCompleted,
          reassignOpen,
          assignments: required
            .filter((task) => assignments[task.id])
            .map((task) => ({
              taskId: task.id,
              userId: assignments[task.id].userId,
            })),
        },
      },
      close,
    );
  }

  return (
    <Modal
      title={
        target.kind === "team"
          ? t("removeTeam")
          : t("removeProjectNamed", { name })
      }
      close={() => {
        if (!isLoading) close();
      }}
      className={styles.removalModal}
      alert
      descriptionId={descriptionId}
    >
      <div className="stack">
        {target.kind === "team" && (
          <p>
            <strong>{name}</strong>
          </p>
        )}
        {query.isError ? (
          <div role="alert">
            {c("offline")}{" "}
            <button className="secondary" onClick={() => void query.refetch()}>
              {c("retry")}
            </button>
          </div>
        ) : !query.currentData ? (
          <p role="status">{c("loading")}</p>
        ) : (
          <>
            <p id={descriptionId}>
              {t("impact", { count: query.currentData.tasks.length })}
            </p>
            <fieldset className="stack">
              <legend>{t("completedQuestion")}</legend>
              <div className="stack">
                <div className={styles.primaryChoice}>
                  <Check
                    label={t("keepCompleted")}
                    checked={keepCompleted}
                    onChange={() => setKeepCompleted(true)}
                  />
                </div>
                <Check
                  label={t("transferCompleted")}
                  checked={!keepCompleted}
                  onChange={() => setKeepCompleted(false)}
                />
              </div>
            </fieldset>
            <Check
              label={t("reassignOpen")}
              checked={reassignOpen}
              onChange={setReassignOpen}
            />
            {required.length > 0 && (
              <AssignmentFlow
                key={required.map((task) => task.id).join(":")}
                tasks={required}
                members={members}
                assignments={assignments}
                onAssign={(taskIds, userId, projectTeamId) =>
                  setAssignments((previous) => ({
                    ...previous,
                    ...Object.fromEntries(
                      taskIds.map((id) => [id, { userId, projectTeamId }]),
                    ),
                  }))
                }
                onClear={(taskId) =>
                  setAssignments((previous) => {
                    const next = { ...previous };
                    delete next[taskId];
                    return next;
                  })
                }
              />
            )}
            {missingMembers && <p role="alert">{t("noEligibleMembers")}</p>}
            <div className="flex flex-wrap justify-end gap-2">
              <button
                className="secondary"
                disabled={isLoading}
                onClick={close}
              >
                {c("cancel")}
              </button>
              <button
                className="primary"
                disabled={isLoading || query.isFetching}
                onClick={() => void remove()}
              >
                {isLoading ? c("loading") : t("confirmRemove")}
              </button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
