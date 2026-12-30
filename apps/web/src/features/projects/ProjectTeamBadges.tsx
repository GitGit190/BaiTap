import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Popover } from "radix-ui";
import type { ProjectTeam } from "@colen/shared";
import styles from "./projects.module.css";

const badgeLimit = 3;
const pointerLeaveDelay = 180;
const graphemes = new Intl.Segmenter();
type OpenMode = "hover" | "focus" | "pressed";

export function ProjectTeamBadges({ teams }: { teams: ProjectTeam[] }) {
  const t = useTranslations("projects");
  const [mode, setMode] = useState<OpenMode | null>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const trigger = useRef<HTMLButtonElement>(null);
  const content = useRef<HTMLDivElement>(null);

  useEffect(() => () => clearTimeout(closeTimer.current), []);

  function keepOpen() {
    clearTimeout(closeTimer.current);
  }

  function closeAfterHover() {
    keepOpen();
    closeTimer.current = setTimeout(() => {
      setMode((current) => (current === "hover" ? null : current));
    }, pointerLeaveDelay);
  }

  if (!teams.length) return null;
  return (
    <Popover.Root
      open={mode !== null}
      onOpenChange={(open) => {
        if (!open) setMode(null);
      }}
    >
      <Popover.Trigger
        ref={trigger}
        className={styles.teamBadges}
        aria-label={t("teams")}
        onPointerEnter={(event) => {
          if (event.pointerType !== "mouse") return;
          keepOpen();
          setMode((current) => current ?? "hover");
        }}
        onPointerLeave={closeAfterHover}
        onFocus={(event) => {
          if (event.currentTarget.matches(":focus-visible")) {
            setMode((current) => (current === "pressed" ? current : "focus"));
          }
        }}
        onBlur={(event) => {
          if (!content.current?.contains(event.relatedTarget)) {
            setMode((current) => (current === "focus" ? null : current));
          }
        }}
        onClick={(event) => {
          event.preventDefault();
          setMode((current) => (current === "pressed" ? null : "pressed"));
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" && content.current) {
            event.preventDefault();
            content.current.focus();
          }
        }}
      >
        {teams.slice(0, badgeLimit).map((team, index) => (
          <span
            className={styles.teamBadge}
            aria-hidden="true"
            key={team.id}
            style={{ zIndex: badgeLimit - index }}
          >
            {Array.from(graphemes.segment(team.name), ({ segment }) => segment)
              .slice(0, 4)
              .join("")}
          </span>
        ))}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          ref={content}
          className={`menu ${styles.teamPopover}`}
          aria-label={t("teams")}
          align="end"
          sideOffset={4}
          collisionPadding={8}
          tabIndex={-1}
          onPointerEnter={keepOpen}
          onPointerLeave={closeAfterHover}
          onOpenAutoFocus={(event) => event.preventDefault()}
          onCloseAutoFocus={(event) => event.preventDefault()}
          onEscapeKeyDown={() => {
            if (content.current?.contains(document.activeElement)) {
              trigger.current?.focus();
            }
          }}
          onFocusOutside={(event) => {
            if (trigger.current?.contains(event.target as Node)) {
              event.preventDefault();
            }
          }}
        >
          <ul className={styles.teamNames}>
            {teams.map((team) => (
              <li key={team.id}>{team.name}</li>
            ))}
          </ul>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
