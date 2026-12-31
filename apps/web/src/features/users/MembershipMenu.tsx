"use client";

import { useRef, useState } from "react";
import { DropdownMenu } from "radix-ui";
import { DotsVerticalIcon } from "@radix-ui/react-icons";
import { useTranslations } from "next-intl";
import type { MembershipTarget } from "@colen/shared";
import { useWrite } from "@/hooks/useWrite";

export function MembershipMenu({
  target,
  onRemove,
  onEdit,
}: {
  target: MembershipTarget;
  onRemove: () => void;
  onEdit?: () => void;
}) {
  const t = useTranslations("membership");
  const openingAction = useRef(false);
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger
        className="icon-button shrink-0"
        aria-label={t("actions")}
      >
        <DotsVerticalIcon />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          className="menu"
          sideOffset={5}
          align="end"
          onCloseAutoFocus={(event) => {
            if (openingAction.current) event.preventDefault();
            openingAction.current = false;
          }}
        >
          {onEdit && (
            <DropdownMenu.Item
              className="option"
              onSelect={() => {
                openingAction.current = true;
                onEdit();
              }}
            >
              {t("changeRole")}
            </DropdownMenu.Item>
          )}
          <DropdownMenu.Item
            className="option"
            onSelect={() => {
              openingAction.current = true;
              onRemove();
            }}
          >
            {t(target.kind === "team" ? "removeTeam" : "removeProject")}
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

export function MembershipRole({
  teamId,
  userId,
  value,
  editing,
  finish,
}: {
  teamId: string;
  userId: string;
  value: string | null;
  editing: boolean;
  finish: () => void;
}) {
  const t = useTranslations("membership");
  const [draft, setDraft] = useState(value ?? "");
  const saving = useRef(false);
  const cancelled = useRef(false);
  const { write, isLoading } = useWrite();

  async function save() {
    if (saving.current || cancelled.current) return;
    const next = draft.trim() || null;
    if (next === value || (!next && !value)) {
      finish();
      return;
    }
    saving.current = true;
    const ok = await write({
      url: "/teams/" + teamId + "/members/" + userId,
      method: "PUT",
      data: { jobTitle: next },
    });
    saving.current = false;
    if (ok) finish();
  }

  if (!editing) return null;
  return (
    <input
      autoFocus
      className="min-w-0 w-full"
      aria-label={t("changeRole")}
      maxLength={255}
      value={draft}
      disabled={isLoading}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => void save()}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          event.currentTarget.blur();
        }
        if (event.key === "Escape") {
          cancelled.current = true;
          finish();
        }
      }}
    />
  );
}
