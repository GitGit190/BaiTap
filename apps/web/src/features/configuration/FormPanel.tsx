"use client";
import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { FileTextIcon } from "@radix-ui/react-icons";
import { type ConfigTaskType } from "@colen/shared";
import { Modal } from "@/components/ui/Modal";
import { Choice } from "@/components/ui/Controls";
import { useConfigurationEditor, newId } from "./ConfigurationProvider";
import { TaskTypeIcon } from "./TaskTypeIcon";
import { FormCanvas } from "./FormCanvas";
import { FormLibrary } from "./FormLibrary";

export function FormPanel() {
  const { config, update, savingTypeIds } = useConfigurationEditor();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const selected = config.types.find((type) => type.id === params.get("form"));
  const [creating, setCreating] = useState(false);
  const open = (id: string) => router.push(pathname + "?form=" + encodeURIComponent(id));
  const back = () => router.push(pathname);

  if (selected) return <FormCanvas key={selected.id} type={selected} onBack={back} />;

  return (
    <>
      <FormLibrary types={config.types} savingTypeIds={savingTypeIds} open={open} create={() => setCreating(true)} />
      {creating && (
        <CreateForm
          types={config.types}
          close={() => setCreating(false)}
          create={(name, source) => {
            const id = newId();
            const original = config.types.find((type) => type.id === source);
            update((draft) => {
              draft.types.push({
                id,
                name,
                icon: original?.icon ?? "checkCircled",
                color: original?.color,
                form: original ? structuredClone(original.form) : [{ id: newId(), name: "", rows: [] }],
              });
            });
            setCreating(false);
            open(id);
          }}
        />
      )}
    </>
  );
}

function CreateForm({
  types,
  close,
  create,
}: {
  types: ConfigTaskType[];
  close: () => void;
  create: (name: string, source: string) => void;
}) {
  const { t } = useConfigurationEditor();
  const [name, setName] = useState("");
  const [source, setSource] = useState("__blank");
  const [error, setError] = useState(false);
  return (
    <Modal title={t("createForm")} close={close}>
      <form className="stack" onSubmit={(event) => {
        event.preventDefault();
        if (!name.trim() || types.some((type) => type.name.toLowerCase() === name.trim().toLowerCase())) {
          setError(true);
          return;
        }
        create(name.trim(), source);
      }}>
        <p>{t("formTypeNotice")}</p>
        <label>{t("formTypeName")}<input autoFocus maxLength={100} value={name} onChange={(event) => {
          setName(event.target.value);
          setError(false);
        }} /></label>
        {error && <p role="alert">{t("formNameInvalid")}</p>}
        <Choice label={t("startingLayout")} value={source} options={[
          { value: "__blank", label: t("blankForm"), icon: <FileTextIcon /> },
          ...types.map((type) => ({ value: type.id, label: type.name, icon: <TaskTypeIcon icon={type.icon} /> })),
        ]} onChange={setSource} />
        <button className="primary" type="submit">{t("create")}</button>
      </form>
    </Modal>
  );
}
