"use client";
import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { FileTextIcon } from "@radix-ui/react-icons";
import { newTaskForm } from "@colen/shared";
import { Modal } from "@/components/ui/Modal";
import { Choice } from "@/components/ui/Controls";
import { useConfigurationEditor, newId } from "./ConfigurationProvider";
import { typeOptions } from "./TaskTypeIcon";
import { FormCanvas } from "./FormCanvas";
import { FormLibrary } from "./FormLibrary";

const BLANK = "__blank";

export function FormPanel() {
  const { config, update, savingFormIds } = useConfigurationEditor();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const selected = config.forms.find((form) => form.id === params.get("form"));
  const [creating, setCreating] = useState(false);
  const open = (id: string) => router.push(pathname + "?form=" + encodeURIComponent(id));

  if (selected) return <FormCanvas key={selected.id} form={selected} onBack={() => router.push(pathname)} />;

  return (
    <>
      <FormLibrary forms={config.forms} types={config.types} savingFormIds={savingFormIds}
        open={open} create={() => setCreating(true)} />
      {creating && (
        <CreateForm
          initialTypeId={params.get("type")}
          close={() => setCreating(false)}
          create={(typeId, name, sourceId) => {
            const id = newId();
            const source = config.forms.find((form) => form.id === sourceId);
            update((draft) => {
              draft.forms.push(source
                ? { ...structuredClone(source), id, name, typeId }
                : newTaskForm(id, name, typeId));
            });
            setCreating(false);
            open(id);
          }}
        />
      )}
    </>
  );
}

function CreateForm({ initialTypeId, close, create }: {
  initialTypeId: string | null;
  close: () => void;
  create: (typeId: string, name: string, sourceId: string) => void;
}) {
  const { t, config } = useConfigurationEditor();
  const [typeId, setTypeId] = useState(
    (config.types.find((type) => type.id === initialTypeId) ?? config.types[0]).id,
  );
  const [name, setName] = useState("");
  const [source, setSource] = useState(BLANK);
  const [error, setError] = useState(false);
  return (
    <Modal title={t("createForm")} close={close}>
      <form className="stack" onSubmit={(event) => {
        event.preventDefault();
        const next = name.trim();
        const taken = config.forms.some((form) =>
          form.typeId === typeId && form.name.toLowerCase() === next.toLowerCase());
        if (!next || taken) {
          setError(true);
          return;
        }
        create(typeId, next, source);
      }}>
        <p>{t("formTypeNotice")}</p>
        <div className="stack gap-1!">
          <span>{t("types")}</span>
          <Choice label={t("types")} externalLabel value={typeId} options={typeOptions(config.types)}
            onChange={(value) => {
              setTypeId(value);
              setError(false);
            }} />
        </div>
        <label>{t("formName")}<input autoFocus maxLength={100} value={name} onChange={(event) => {
          setName(event.target.value);
          setError(false);
        }} /></label>
        {error && <p role="alert">{t("formNameInvalid")}</p>}
        <div className="stack gap-1!">
          <span>{t("startingLayout")}</span>
          <Choice label={t("startingLayout")} externalLabel value={source} options={[
            { value: BLANK, label: t("blankForm"), icon: <FileTextIcon /> },
            ...config.forms.map((form) => ({ value: form.id, label: form.name, icon: <FileTextIcon /> })),
          ]} onChange={setSource} />
        </div>
        <button className="primary" type="submit">{t("create")}</button>
      </form>
    </Modal>
  );
}
