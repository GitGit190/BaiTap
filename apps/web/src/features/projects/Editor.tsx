import { useForm, Controller } from "react-hook-form";
import { useRef, type ReactNode } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useTranslations } from "next-intl";
import { Choice } from "@/components/ui/Controls";
import { Modal } from "@/components/ui/Modal";
import { useWrite } from "@/hooks/useWrite";
import type { RequestOptions } from "@/axios/axios";

type Field = {
  name: string;
  label: string;
  value?: string;
  optional?: boolean;
  type?: string;
  multiline?: boolean;
  maxLength?: number;
  options?: { value: string; label: string }[];
  locked?: boolean;
  width?: "wide" | "compact";
  parse?: (value: string) => string | boolean;
  normalize?: (value: string) => string;
  validate?: (value: string) => string | undefined;
};
export function Editor({
  title,
  fields,
  request,
  close,
  note,
  children,
  saveLabel,
  saveOnBlur = false,
}: {
  title: string;
  fields: Field[];
  request: RequestOptions;
  close: () => void;
  note?: string;
  children?: ReactNode;
  saveLabel?: string;
  saveOnBlur?: boolean;
}) {
  const c = useTranslations("common"),
    t = useTranslations("projects");
  const { write, isLoading } = useWrite();
  const lastSavedRef = useRef<Record<string, string>>(
    Object.fromEntries(fields.map((f) => [f.name, f.value ?? ""])),
  );
  const schema = z
    .record(z.string(), z.string())
    .refine((v) => fields.every((f) => f.optional || v[f.name]?.trim()));
  const {
    register,
    handleSubmit,
    control,
    getValues,
    setValue,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: Object.fromEntries(
      fields.map((f) => [f.name, f.value ?? ""]),
    ),
  });

  function serializeField(f: Field, raw: string) {
    return f.optional && !raw ? null : (f.parse?.(raw) ?? raw);
  }

  function validateField(f: Field, raw: string): string | undefined {
    if (!f.optional && !raw.trim()) return t("requiredField");
    return f.validate?.(raw);
  }

  async function handleFieldBlur(f: Field) {
    const raw = getValues(f.name) ?? "";
    const normalized = f.normalize ? f.normalize(raw) : raw;
    if (normalized !== raw) {
      setValue(f.name, normalized, { shouldDirty: true });
    }
    const message = validateField(f, normalized);
    if (message) {
      setError(f.name, { type: "manual", message });
      return;
    }
    clearErrors(f.name);
    if (!saveOnBlur || f.locked || normalized === lastSavedRef.current[f.name]) {
      return;
    }
    const ok = await write({
      ...request,
      data: { [f.name]: serializeField(f, normalized) },
    });
    if (ok) {
      lastSavedRef.current[f.name] = normalized;
    }
  }

  const hasFieldMessages = fields.some((f) => Boolean(errors[f.name]?.message));

  return (
    <Modal title={title} close={close}>
      <form
        className="stack edit-form-grid"
        onSubmit={handleSubmit(async (values) => {
          let hasError = false;
          const normalizedValues: Record<string, string> = {};
          for (const f of fields) {
            const raw = values[f.name] ?? "";
            const normalized = f.normalize ? f.normalize(raw) : raw;
            if (normalized !== raw) {
              setValue(f.name, normalized, { shouldDirty: true });
            }
            normalizedValues[f.name] = normalized;
            const message = validateField(f, normalized);
            if (message) {
              setError(f.name, { type: "manual", message });
              hasError = true;
            }
          }
          if (hasError) return;

          const data: Record<string, string | boolean | null> = {};
          for (const f of fields) {
            if (f.locked) continue;
            const value = normalizedValues[f.name];
            if (!saveOnBlur || value !== lastSavedRef.current[f.name]) {
              data[f.name] = serializeField(f, value);
            }
          }
          if (saveOnBlur && Object.keys(data).length === 0) {
            close();
            return;
          }
          const ok = await write(
            { ...request, ...(fields.length ? { data } : {}) },
            close,
          );
          if (ok) {
            for (const f of fields) {
              if (!f.locked) lastSavedRef.current[f.name] = normalizedValues[f.name];
            }
          }
        })}
      >
        {note && <p>{note}</p>}
        {fields.map((f) => {
          const fieldError = errors[f.name]?.message;
          return (
            <label key={f.name} data-field-width={f.width}>
              {f.label}
              {f.options ? (
                <Controller
                  name={f.name}
                  control={control}
                  render={({ field }) => (
                    <Choice
                      label={f.label}
                      externalLabel
                      options={f.options!}
                      value={field.value}
                      disabled={f.locked}
                      onChange={field.onChange}
                    />
                  )}
                />
              ) : f.multiline ? (
                <textarea
                  {...register(f.name, {
                    onBlur: () => void handleFieldBlur(f),
                  })}
                  maxLength={f.maxLength}
                  rows={3}
                  required={!f.optional}
                  readOnly={f.locked}
                />
              ) : (
                <input
                  {...register(f.name, {
                    onBlur: () => void handleFieldBlur(f),
                  })}
                  type={f.type}
                  required={!f.optional}
                  readOnly={f.locked}
                />
              )}
              {fieldError && (
                <span role="alert" className="text-danger text-xs">
                  {String(fieldError)}
                </span>
              )}
            </label>
          );
        })}
        {Object.keys(errors).length > 0 && !hasFieldMessages && (
          <span role="alert">{t("retry")}</span>
        )}
        {children}
        {!saveOnBlur && (
          <button disabled={isLoading} className="primary">
            {saveLabel ?? c(fields.length ? "save" : "confirm")}
          </button>
        )}
      </form>
    </Modal>
  );
}
