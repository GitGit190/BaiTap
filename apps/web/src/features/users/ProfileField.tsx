"use client";
import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { userSchema } from "@colen/shared";
import { useWrite } from "@/hooks/useWrite";

export function ProfileField({
  userId,
  field,
  label,
  value,
}: {
  userId: string;
  field: "displayName" | "email";
  label: string;
  value: string;
}) {
  const t = useTranslations("projects");
  const auth = useTranslations("auth");
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const [invalid, setInvalid] = useState(false);
  const cancelled = useRef(false);
  const saving = useRef(false);
  const { write, isLoading } = useWrite();

  async function save() {
    if (cancelled.current || saving.current) return;
    const next = draft.trim();
    if (next === value) {
      setEditing(false);
      return;
    }
    if (!userSchema.shape[field].safeParse(next).success) {
      setInvalid(true);
      return;
    }
    saving.current = true;
    setInvalid(false);
    const ok = await write({
      url: "/users/" + userId,
      method: "PATCH",
      data: { [field]: next },
    });
    saving.current = false;
    if (ok) setEditing(false);
  }

  return (
    <>
      {editing ? (
        <input
          autoFocus
          aria-label={label}
          aria-invalid={invalid}
          type={field === "email" ? "email" : "text"}
          value={draft}
          disabled={isLoading}
          onChange={(event) => {
            setDraft(event.target.value);
            setInvalid(false);
          }}
          onBlur={() => void save()}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              event.currentTarget.blur();
            }
            if (event.key === "Escape") {
              cancelled.current = true;
              setEditing(false);
              setInvalid(false);
            }
          }}
        />
      ) : (
        <button
          type="button"
          className="text-left hover:underline focus-visible:underline"
          aria-label={label + " · " + value}
          onClick={() => {
            cancelled.current = false;
            setDraft(value);
            setInvalid(false);
            setEditing(true);
          }}
        >
          {value}
        </button>
      )}
      {invalid && (
        <span role="alert" className="text-danger">
          {field === "email" ? auth("invalid") : t("requiredField")}
        </span>
      )}
    </>
  );
}
