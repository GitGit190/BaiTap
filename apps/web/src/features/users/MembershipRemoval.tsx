"use client";

import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import type { MembershipTarget } from "@colen/shared";
import { Modal } from "@/components/ui/Modal";
import { Check } from "@/components/ui/Controls";
import { membershipPath, userDetailApi } from "@/services/userDetailApi";
import { useWrite } from "@/hooks/useWrite";
import { AssignmentFlow } from "./AssignmentFlow";
import styles from "./membership.module.css";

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
  const [assignments, setAssignments] = useState<Record<string, string>>({});
  const required = (query.currentData?.tasks ?? []).filter((task) =>
    task.completed ? !keepCompleted : reassignOpen,
  );
  const complete = required.every((task) => !!assignments[task.id]);
  const members = query.currentData?.members ?? [];
  const missingMembers = required.some(
    (task) =>
      !members.some((member) => member.projectTeamId === task.projectTeamId),
  );

  async function remove() {
    if (!query.currentData || query.isFetching || !complete || isLoading)
      return;
    await write(
      {
        url: membershipPath(userId, target) + "/remove",
        method: "POST",
        data: {
          keepCompleted,
          reassignOpen,
          assignments: required.map((task) => ({
            taskId: task.id,
            userId: assignments[task.id],
          })),
        },
      },
      close,
    );
  }

  return (
    <Modal
      title={t(target.kind === "team" ? "removeTeam" : "removeProject")}
      close={() => {
        if (!isLoading) close();
      }}
      className={styles.removalModal}
      alert
      descriptionId={descriptionId}
    >
      <div className="stack">
        <p id={descriptionId}>
          <strong>{name}</strong>
        </p>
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
            <p>{t("impact", { count: query.currentData.tasks.length })}</p>
            <fieldset className="stack">
              <legend>{t("completedQuestion")}</legend>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className={keepCompleted ? "primary" : styles.outline}
                  aria-pressed={keepCompleted}
                  onClick={() => setKeepCompleted(true)}
                >
                  {t("keepCompleted")}
                </button>
                <button
                  type="button"
                  className={keepCompleted ? styles.outline : "primary"}
                  aria-pressed={!keepCompleted}
                  onClick={() => setKeepCompleted(false)}
                >
                  {t("transferCompleted")}
                </button>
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
                onAssign={(taskIds, userId) =>
                  setAssignments((previous) => ({
                    ...previous,
                    ...Object.fromEntries(taskIds.map((id) => [id, userId])),
                  }))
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
                disabled={!complete || isLoading || query.isFetching}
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
