"use client";
import { useState } from "react";

/** Keeps typing local and commits on blur or Enter, when the configuration saves. */
export function CommitInput({ label, value, maxLength, placeholder, required = false, className, autoFocus, onFocus, onBlur, onCommit }: {
  label: string;
  value: string;
  maxLength: number;
  placeholder?: string;
  /** Restores the saved value instead of committing an empty one. */
  required?: boolean;
  className?: string;
  autoFocus?: boolean;
  onFocus?: () => void;
  onBlur?: () => void;
  onCommit: (value: string) => void;
}) {
  const [draft, setDraft] = useState<string>();
  return <input aria-label={label} className={className} maxLength={maxLength} placeholder={placeholder}
    autoFocus={autoFocus} value={draft ?? value} onFocus={onFocus}
    onChange={(event) => setDraft(event.target.value)}
    onBlur={() => {
      const next = draft?.trim();
      if (next !== undefined && next !== value && (next || !required)) onCommit(next);
      setDraft(undefined);
      onBlur?.();
    }}
    onKeyDown={(event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        event.currentTarget.blur();
      }
    }} />;
}
