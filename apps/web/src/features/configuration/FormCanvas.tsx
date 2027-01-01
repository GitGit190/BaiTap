"use client";
import { useEffect, useState } from "react";
import {
  DndContext, DragOverlay, PointerSensor, pointerWithin, useDraggable,
  useDroppable, useSensor, useSensors,
} from "@dnd-kit/core";
import {
  ArrowDownIcon, ArrowLeftIcon, ArrowUpIcon, Cross2Icon, DragHandleDots2Icon,
  EyeOpenIcon, PlusIcon,
} from "@radix-ui/react-icons";
import {
  formDefaults, type ConfigTaskType, type CustomField, type FieldValue,
} from "@colen/shared";
import { Modal } from "@/components/ui/Modal";
import { newId, useConfigurationEditor } from "./ConfigurationProvider";
import { ConfiguredFields } from "./ConfiguredFields";
import { ConfigurationSavingIndicator } from "./ConfigurationSavingIndicator";
import { FieldTypePicker } from "./FieldTypePicker";
import { InlineName } from "./InlineName";
import { moveFormField, removeFormField, type FieldLocation, type FormLayout } from "./form-layout";
import styles from "./form-editor.module.css";

export function FormCanvas({ type, onBack }: { type: ConfigTaskType; onBack: () => void }) {
  const { t, config, update, savingTypeIds, setImpactTarget } = useConfigurationEditor();
  const [selected, setSelected] = useState<string>();
  const [dragging, setDragging] = useState<string>();
  const [preview, setPreview] = useState(false);
  const [values, setValues] = useState<Record<string, FieldValue>>({});
  const [creatingField, setCreatingField] = useState(false);
  const [removeGroup, setRemoveGroup] = useState<string>();
  useEffect(() => () => setImpactTarget(null), [setImpactTarget]);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
  const used = new Set(type.form.flatMap((group) => group.rows.flat()));
  const field = config.fields.find((item) => item.id === selected);
  const editType = (edit: (draft: ConfigTaskType) => void) => update((draft) => {
    const current = draft.types.find((item) => item.id === type.id);
    if (current) edit(current);
  });
  const setLayout = (layout: FormLayout) => editType((draft) => { draft.form = layout; });
  const place = (id: string, location: FieldLocation) => {
    if (!config.fields.some((item) => item.id === id)) return;
    setLayout(moveFormField(type.form, id, location));
    setSelected(id);
  };
  const append = (id: string, groupId = type.form[0]?.id) => {
    if (!groupId) {
      const newGroup = { id: newId(), name: "", rows: [[id]] };
      editType((draft) => { draft.form.push(newGroup); });
      setSelected(id);
      return;
    }
    const group = type.form.find((item) => item.id === groupId);
    if (group) place(id, { groupId, rowIndex: group.rows.length });
  };
  const moveGroup = (index: number, offset: number) => {
    const next = [...type.form];
    const target = index + offset;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setLayout(next);
  };
  const updateField = (patch: Partial<CustomField>) => {
    if (field) update((draft) => {
      const current = draft.fields.find((item) => item.id === field.id);
      if (current) Object.assign(current, patch);
    });
  };
  const changeFieldType = (id: string, type: CustomField["type"]) => {
    update((draft) => {
      const current = draft.fields.find((item) => item.id === id);
      if (current) Object.assign(current, { type, defaultValue: null });
    });
  };
  return (
    <section className={styles.editor}>
      <div className={styles.heading}>
        <button className="secondary" onClick={onBack}><ArrowLeftIcon aria-hidden /> {t("forms")}</button>
        <div className={styles.actions}>
          <button className="secondary" onClick={() => {
            if (!preview) setValues(formDefaults(config, type));
            setPreview(!preview);
          }}><EyeOpenIcon aria-hidden /> {preview ? t("edit") : t("preview")}</button>
        </div>
      </div>
      <DndContext sensors={sensors} collisionDetection={pointerWithin}
        onDragStart={({ active }) => {
          setDragging(active.data.current?.fieldId as string);
          setImpactTarget({ kind: "type", id: type.id });
        }}
        onDragCancel={() => { setDragging(undefined); setImpactTarget(null); }}
        onDragEnd={({ active, over }) => {
          const location = over?.data.current?.location as FieldLocation | undefined;
          const id = active.data.current?.fieldId as string | undefined;
          if (location && id) {
            if (!location.groupId) append(id);
            else place(id, location);
          }
          setDragging(undefined);
          setImpactTarget(null);
        }}>
        <div className={preview ? styles.previewLayout : styles.workspace}>
          <div className={styles.canvas}>
            <header className={styles.canvasHeader} style={{ borderTopColor: type.color ?? "#e4c43a" }}>
              {preview ? <h2>{type.name}</h2> : (
                <label className={styles.titleLabel}>
                  <span className="inline-flex items-center gap-2">
                    {t("formTypeName")}
                    {savingTypeIds.includes(type.id) && <ConfigurationSavingIndicator />}
                  </span>
                  <input value={type.name} maxLength={100}
                    onFocus={() => setImpactTarget({ kind: "type", id: type.id })}
                    onBlur={() => setImpactTarget(null)} onChange={(event) =>
                    editType((draft) => { draft.name = event.target.value; })} />
                </label>
              )}
              <p>{t(preview ? "formPreviewDescription" : "formCanvasDescription")}</p>
            </header>
            {preview ? (
              <ConfiguredFields config={config} type={type} values={values} people={[]}
                onChange={(id, value) => setValues((current) => ({ ...current, [id]: value }))} />
            ) : <>
              {!type.form.length && <DropSlot location={{ groupId: "", rowIndex: 0 }}
                active={!!dragging} empty />}
              {type.form.map((group, gi) => (
                <section className={styles.group} key={group.id}>
                  <div className={styles.groupHeader}>
                    <input aria-label={t("groupName")} placeholder={t("groupName")} value={group.name}
                      onFocus={() => setImpactTarget({ kind: "type", id: type.id })}
                      onBlur={() => setImpactTarget(null)}
                      onChange={(event) => editType((draft) => {
                        draft.form.find((item) => item.id === group.id)!.name = event.target.value;
                      })} />
                    <button className="icon-button" disabled={gi === 0} aria-label={t("moveUp")}
                      onClick={() => moveGroup(gi, -1)}><ArrowUpIcon /></button>
                    <button className="icon-button" disabled={gi === type.form.length - 1} aria-label={t("moveDown")}
                      onClick={() => moveGroup(gi, 1)}><ArrowDownIcon /></button>
                    <button className="icon-button" aria-label={t("removeGroup")}
                      onClick={() => setRemoveGroup(group.id)}><Cross2Icon /></button>
                  </div>
                  {group.rows.map((row, ri) => (
                    <div key={ri}>
                      <DropSlot location={{ groupId: group.id, rowIndex: ri }} active={!!dragging} />
                      <div className={styles.row}>
                        {row.map((id, ci) => {
                          const item = config.fields.find((entry) => entry.id === id);
                          return item && (
                            <div className={styles.column} key={id}>
                              <DropSlot location={{ groupId: group.id, rowIndex: ri, columnIndex: ci }} active={!!dragging} horizontal />
                              <CanvasField field={item} selected={selected === id} onSelect={() => setSelected(id)}
                                onTypeChange={(next) => changeFieldType(id, next)}
                                onRemove={() => { setLayout(removeFormField(type.form, id)); setSelected(undefined); }} />
                            </div>
                          );
                        })}
                        <DropSlot location={{ groupId: group.id, rowIndex: ri, columnIndex: row.length }}
                          active={!!dragging} horizontal />
                      </div>
                    </div>
                  ))}
                  <DropSlot location={{ groupId: group.id, rowIndex: group.rows.length }}
                    active={!!dragging} empty={!group.rows.length} />
                </section>
              ))}
              <button className={styles.addGroup} onClick={() => editType((draft) => {
                draft.form.push({ id: newId(), name: "", rows: [] });
              })}><PlusIcon aria-hidden /> {t("addGroup")}</button>
            </>}
          </div>
          {!preview && <aside className={styles.palette}>
            <h3>{t("fields")}</h3>
            <p>{t("dragFieldsDescription")}</p>
            <div className={styles.fieldList}>
              {config.fields.map((item) => (
                <PaletteField key={item.id} field={item} selected={selected === item.id}
                  onTypeChange={(next) => changeFieldType(item.id, next)}
                  used={used.has(item.id)} onSelect={() => setSelected(item.id)}
                  onAdd={() => append(item.id)} />
              ))}
            </div>
            {!config.fields.length && <p>{t("noCustomFields")}</p>}
            <button className="primary" onClick={() => setCreatingField(true)}>
              <PlusIcon aria-hidden /> {t("addField")}
            </button>
            {field && <FieldProperties field={field} onChange={updateField} />}
          </aside>}
        </div>
        <DragOverlay>{dragging && <div className={styles.dragLabel}>
          {config.fields.find((item) => item.id === dragging)?.name}
        </div>}</DragOverlay>
      </DndContext>
      {creatingField && <CreateField close={() => setCreatingField(false)} create={(item) => {
        update((draft) => { draft.fields.push(item); });
        setSelected(item.id);
        setCreatingField(false);
      }} />}
      {removeGroup && <Modal title={t("removeGroup")} close={() => setRemoveGroup(undefined)}>
        <p>{t("removeGroupNotice")}</p>
        <button className="secondary destructive" onClick={() => {
          setLayout(type.form.filter((group) => group.id !== removeGroup));
          setRemoveGroup(undefined);
        }}>{t("remove")}</button>
      </Modal>}
    </section>
  );
}

function DropSlot({ location, active, horizontal = false, empty = false }: {
  location: FieldLocation; active: boolean; horizontal?: boolean; empty?: boolean;
}) {
  const { t } = useConfigurationEditor();
  const { setNodeRef, isOver } = useDroppable({
    id: "drop:" + JSON.stringify(location), data: { location }, disabled: !active,
  });
  return <div ref={setNodeRef} aria-hidden className={[
    horizontal ? styles.columnDrop : styles.rowDrop,
    active ? styles.dropActive : "", isOver ? styles.dropOver : "", empty ? styles.emptyDrop : "",
  ].join(" ")}>{empty && t("emptyFormHint")}</div>;
}

function DragHandle({ fieldId, source, label }: {
  fieldId: string; source: "palette" | "canvas"; label: string;
}) {
  const { attributes, listeners, setNodeRef } = useDraggable({
    id: source + ":" + fieldId, data: { fieldId },
  });
  return <button ref={setNodeRef} className={styles.handle} {...attributes} {...listeners}
    aria-label={label}><DragHandleDots2Icon aria-hidden /></button>;
}

function PaletteField({ field, selected, used, onSelect, onAdd, onTypeChange }: {
  field: CustomField; selected: boolean; used: boolean; onSelect: () => void; onAdd: () => void;
  onTypeChange: (type: CustomField["type"]) => void;
}) {
  const { t } = useConfigurationEditor();
  return <div className={styles.paletteField} data-selected={selected}>
    <DragHandle source="palette" fieldId={field.id} label={t("dragField") + " · " + field.name} />
    <FieldTypePicker value={field.type} fieldId={field.id} onChange={onTypeChange} />
    <button className={styles.fieldName} onClick={onSelect}>{field.name}</button>
    <button className="icon-button" disabled={used} aria-label={t("placeField") + " · " + field.name}
      onClick={onAdd}><PlusIcon /></button>
  </div>;
}

function CanvasField({ field, selected, onSelect, onRemove, onTypeChange }: {
  field: CustomField; selected: boolean; onSelect: () => void; onRemove: () => void;
  onTypeChange: (type: CustomField["type"]) => void;
}) {
  const { t } = useConfigurationEditor();
  return <div className={styles.canvasField} data-selected={selected}>
    <div className={styles.fieldHeader}>
      <DragHandle source="canvas" fieldId={field.id} label={t("dragField") + " · " + field.name} />
      <button className={styles.fieldName} onClick={onSelect}>
        {field.name}
      </button>
      <button className="icon-button" aria-label={t("remove") + " · " + field.name} onClick={onRemove}><Cross2Icon /></button>
    </div>
    <div className={styles.fieldPlaceholder}>
      <FieldTypePicker value={field.type} fieldId={field.id} onChange={onTypeChange} /> {t(field.type)}
    </div>
  </div>;
}

function FieldProperties({ field, onChange }: {
  field: CustomField;
  onChange: (patch: Partial<CustomField>) => void;
}) {
  return <section className={styles.properties}>
    <InlineName target={{ kind: "field", id: field.id }} value={field.name}
      onChange={(name) => onChange({ name })} />
    <FieldTypePicker value={field.type} fieldId={field.id}
      onChange={(type) => onChange({ type, defaultValue: null })} />
  </section>;
}

function CreateField({ close, create }: { close: () => void; create: (field: CustomField) => void }) {
  const { t } = useConfigurationEditor();
  const [name, setName] = useState("");
  const [type, setType] = useState<CustomField["type"]>("text");
  const [invalid, setInvalid] = useState(false);
  return <Modal title={t("addField")} close={close}>
    <form className="stack" onSubmit={(event) => {
      event.preventDefault();
      if (!name.trim()) {
        setInvalid(true);
        return;
      }
      create({
        id: newId(), name: name.trim(), type, options: [],
        defaultValue: null, required: false, readOnly: false, visibleWhen: null, requiredWhen: null,
      });
    }}>
      <label>{t("name")}<input autoFocus maxLength={100} value={name}
        onChange={(event) => setName(event.target.value)} /></label>
      <div className="flex items-center gap-2">
        <span>{t("type")}</span>
        <FieldTypePicker value={type} onChange={setType} />
        <span>{t(type)}</span>
      </div>
      {invalid && <p role="alert">{t("invalid")}</p>}
      <button className="primary" type="submit">{t("create")}</button>
    </form>
  </Modal>;
}
