"use client";
import { useRef, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Cross2Icon, UploadIcon } from "@radix-ui/react-icons";
import { ATTACHMENT_MAX_BYTES, type Attachment } from "@colen/shared";
import { attachmentsApi, attachmentUrl } from "@/services/attachmentsApi";
import styles from "./configured-fields.module.css";

export function AttachmentField({
  label,
  value,
  disabled,
  uploadPath,
  taskId,
  onChange,
}: {
  label: string;
  value: string[];
  disabled: boolean;
  /** Missing in previews, where nothing can be uploaded. */
  uploadPath?: string;
  taskId?: string;
  onChange: (ids: string[]) => void;
}) {
  const t = useTranslations("configuration");
  const input = useRef<HTMLInputElement>(null);
  const latest = useRef(value);
  const [uploaded, setUploaded] = useState<Attachment[]>([]);
  const [error, setError] = useState<string>();
  const [over, setOver] = useState(false);
  const [pending, setPending] = useState(0);
  const saved = attachmentsApi.useTaskAttachmentsQuery(taskId ?? "", { skip: !taskId });
  const [upload] = attachmentsApi.useUploadAttachmentMutation();
  const locked = disabled || !uploadPath;
  const files = [...(saved.currentData ?? []), ...uploaded].filter((file) =>
    value.includes(file.id),
  );

  function change(ids: string[]) {
    latest.current = ids;
    onChange(ids);
  }
  async function add(list: FileList | null) {
    if (!list || locked) return;
    latest.current = value;
    setError(undefined);
    const selected = [...list];
    setPending((count) => count + selected.length);
    for (const file of selected) {
      if (file.size > ATTACHMENT_MAX_BYTES) {
        setError(t("fileTooLarge", { name: file.name, size: ATTACHMENT_MAX_BYTES / 1024 / 1024 }));
      } else {
        const result = await upload({ path: uploadPath, file });
        if (result.data) {
          const { data } = result;
          setUploaded((old) => [...old, data]);
          change([...latest.current, data.id]);
        } else setError(t("uploadFailed", { name: file.name }));
      }
      setPending((count) => count - 1);
    }
  }
  return (
    <div
      role="group"
      aria-label={label}
      className={styles.attachments}
      data-over={over}
      onDragOver={(event) => {
        event.preventDefault();
        if (!locked) setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        event.preventDefault();
        setOver(false);
        void add(event.dataTransfer.files);
      }}
    >
      <AttachmentList
        files={files}
        linked={!!uploadPath}
        remove={locked ? undefined : (id) => change(value.filter((item) => item !== id))}
      />
      <input
        ref={input}
        type="file"
        multiple
        hidden
        aria-label={label}
        disabled={locked}
        onChange={(event) => {
          void add(event.target.files).finally(() => {
            if (input.current) input.current.value = "";
          });
        }}
      />
      <button type="button" className="secondary" disabled={locked || pending > 0}
        onClick={() => input.current?.click()}>
        <UploadIcon aria-hidden /> {t(pending > 0 ? "uploading" : "chooseFiles")}
      </button>
      {error && <span role="alert" className={styles.error}>{error}</span>}
    </div>
  );
}

export function AttachmentList({ files, linked = true, remove }: {
  files: Attachment[];
  linked?: boolean;
  remove?: (id: string) => void;
}) {
  const t = useTranslations("configuration");
  const format = useFormatter();
  if (!files.length) return null;
  return (
    <ul className={styles.files}>
      {files.map((file) => (
        <li key={file.id}>
          {linked ? <a href={attachmentUrl(file.id)} download={file.name}>{file.name}</a> : <span>{file.name}</span>}
          <span className="subtle">
            {format.number(Math.ceil(file.size / 1024))} KB
          </span>
          {remove && (
            <button type="button" className="icon-button"
              aria-label={t("remove") + " · " + file.name} onClick={() => remove(file.id)}>
              <Cross2Icon aria-hidden />
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}
