"use client";
import { useRef, useState } from "react";
import { useConfigurationEditor } from "./ConfigurationProvider";
import type { ConfigurationTarget } from "@/services/configurationApi";
import styles from "./configuration.module.css";

export function InlineName({
  value,
  color,
  target,
  onChange,
}: {
  value: string;
  color?: string;
  target: ConfigurationTarget;
  onChange: (value: string) => void;
}) {
  const { t, setImpactTarget } = useConfigurationEditor();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const [invalid, setInvalid] = useState(false);
  const cancelled = useRef(false);

  function save() {
    if (cancelled.current) return;
    const next = draft.trim();
    if (!next) {
      setInvalid(true);
      return;
    }
    if (next !== value) onChange(next);
    setImpactTarget(null);
    setInvalid(false);
    setEditing(false);
  }

  if (!editing)
    return (
      <button
        type="button"
        className={styles.displayName}
        style={{ color }}
        aria-label={t("name") + " · " + value}
        onClick={() => {
          cancelled.current = false;
          setDraft(value);
          setInvalid(false);
          setEditing(true);
          setImpactTarget(target);
        }}
      >
        {value}
      </button>
    );
  return (
    <span className={styles.nameEditor}>
      <input
        autoFocus
        style={{ color }}
        aria-label={t("name")}
        aria-invalid={invalid}
        value={draft}
        maxLength={100}
        onChange={(event) => {
          setDraft(event.target.value);
          setInvalid(false);
        }}
        onBlur={save}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            event.currentTarget.blur();
          }
          if (event.key === "Escape") {
            event.preventDefault();
            cancelled.current = true;
            setImpactTarget(null);
            setInvalid(false);
            setEditing(false);
          }
        }}
      />
      {invalid && (
        <span role="alert" className={styles.nameError}>
          {t("nameRequired")}
        </span>
      )}
    </span>
  );
}
