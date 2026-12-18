import { useForm, Controller } from "react-hook-form";
import type { ReactNode } from "react";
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
};
export function Editor({
  title,
  fields,
  request,
  close,
  note,
  children,
  saveLabel,
}: {
  title: string;
  fields: Field[];
  request: RequestOptions;
  close: () => void;
  note?: string;
  children?: ReactNode;
  saveLabel?: string;
}) {
  const c = useTranslations("common"),
    t = useTranslations("projects");
  const { write, isLoading } = useWrite();
  const schema = z
    .record(z.string(), z.string())
    .refine((v) => fields.every((f) => f.optional || v[f.name]?.trim()));
  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: Object.fromEntries(
      fields.map((f) => [f.name, f.value ?? ""]),
    ),
  });
  return (
    <Modal title={title} close={close}>
      <form
        className="stack edit-form-grid"
        onSubmit={handleSubmit((values) => {
          const data: Record<string, string | boolean | null> = {};
          for (const f of fields)
            if (!f.locked)
              data[f.name] =
                f.optional && !values[f.name]
                  ? null
                  : (f.parse?.(values[f.name]) ?? values[f.name]);
          void write({ ...request, ...(fields.length ? { data } : {}) }, close);
        })}
      >
        {note && <p>{note}</p>}
        {fields.map((f) => (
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
                {...register(f.name)}
                maxLength={f.maxLength}
                rows={3}
                required={!f.optional}
                readOnly={f.locked}
              />
            ) : (
              <input
                {...register(f.name)}
                type={f.type}
                required={!f.optional}
                readOnly={f.locked}
              />
            )}
          </label>
        ))}
        {Object.keys(errors).length > 0 && (
          <span role="alert">{t("retry")}</span>
        )}
        {children}
        <button disabled={isLoading} className="primary">
          {saveLabel ?? c(fields.length ? "save" : "confirm")}
        </button>
      </form>
    </Modal>
  );
}
