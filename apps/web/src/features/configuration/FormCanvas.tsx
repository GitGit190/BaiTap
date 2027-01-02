"use client";
import { Fragment, useEffect, useState, type ReactNode } from "react";
import {
  DndContext, DragOverlay, PointerSensor, pointerWithin, useDraggable,
  useDroppable, useSensor, useSensors,
} from "@dnd-kit/core";
import {
  ArrowDownIcon, ArrowLeftIcon, ArrowUpIcon, DragHandleDots2Icon,
  EyeOpenIcon, GroupIcon, PlusIcon, TrashIcon,
} from "@radix-ui/react-icons";
import {
  fieldOnForm, newCustomField, PRIORITY_FIELD_ID, releaseCondition, formDefaults, isRequiredFormField, isEmptyValue, supportsDefault, systemFieldIds, TITLE_FIELD_ID, type CustomField, type FieldValue, type FormBlock,
  type FormField, type TaskForm,
} from "@colen/shared";
import { fieldName, useFieldOptions } from "./builtin-fields";
import { ConditionBlock } from "./ConditionBlock";
import { Modal } from "@/components/ui/Modal";
import { Check, Choice } from "@/components/ui/Controls";
import { newId, useConfigurationEditor } from "./ConfigurationProvider";
import { CommitInput } from "./CommitInput";
import { ConfiguredFields, fieldTitle, uniqueLines } from "./ConfiguredFields";
import { ConfigurationSavingIndicator } from "./ConfigurationSavingIndicator";
import { DefaultValueField } from "./DefaultValueField";
import { FieldPreview } from "./FieldPreview";
import { FieldTypeIcon } from "./FieldTypeIcon";
import { FieldTypePicker } from "./FieldTypePicker";
import { InlineName } from "./InlineName";
import { typeOptions } from "./TaskTypeIcon";
import {
  addCondition, appendFormField, groupFormFields, moveFormBlock, placeFormField, placeFormGroup,
  removeFormField, renameFormGroup, ungroupFormFields, updateConditionOptions, updateFormField, type FieldLocation,
} from "./form-layout";
import styles from "./form-editor.module.css";

type DragItem =
  | { source: "palette" | "canvas"; fieldId: string }
  | { source: "group"; groupId: string; name: string };

export function FormCanvas({ form, onBack }: { form: TaskForm; onBack: () => void }) {
  const { t, config, update, savingFormIds, setImpactTarget } = useConfigurationEditor();
  const [selected, setSelected] = useState<string>();
  const [checked, setChecked] = useState<ReadonlySet<string>>(new Set());
  const [newGroupId, setNewGroupId] = useState<string>();
  const [dragging, setDragging] = useState<DragItem>();
  const [preview, setPreview] = useState(false);
  const [values, setValues] = useState<Record<string, FieldValue>>({});
  const [system, setSystem] = useState({ title: "", summary: "" });
  const [creatingField, setCreatingField] = useState(false);
  const [deleting, setDeleting] = useState(false);
  useEffect(() => () => setImpactTarget(null), [setImpactTarget]);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
  const type = config.types.find((item) => item.id === form.typeId);
  const color = type?.color ?? "#e4c43a";
  // A form holds each field once, so the palette only offers the ones not placed yet.
  const placed = new Set(form.fields.map((item) => item.fieldId));
  const available = config.fields.filter((item) => !placed.has(item.id));
  const selectedField = config.fields.find((item) => item.id === selected);
  const grouping = form.fields.filter((item) => checked.has(item.fieldId)).length;
  const showImpact = () => setImpactTarget({ kind: "form", id: form.id });
  const hideImpact = () => setImpactTarget(null);

  const editForm = (edit: (form: TaskForm) => TaskForm) => update((draft) => {
    draft.forms = draft.forms.map((item) => item.id === form.id ? edit(item) : item);
  });
  const editField = (id: string, patch: Partial<CustomField>) => update((draft) => {
    const current = draft.fields.find((item) => item.id === id);
    if (current) Object.assign(current, patch);
  });
  const changeFieldType = (id: string, next: CustomField["type"]) =>
    editField(id, { type: next, defaultValue: null });
  const append = (id: string) => {
    editForm((current) => appendFormField(current, id));
    setSelected(id);
  };
  const nameOf = (id: string) => fieldTitle(id, config.fields.find((item) => item.id === id), t);

  const renderField = (id: string) => {
    const settings = form.fields.find((item) => item.fieldId === id);
    if (!settings) return null;
    const shared = config.fields.find((item) => item.id === id);
    const field = shared && fieldOnForm(form, shared);
    return <CanvasField settings={settings} field={field} name={nameOf(id)} selected={selected === id}
      checked={checked.has(id)} onSelect={() => setSelected(id)}
      onCheck={(value) => setChecked((current) => {
        const next = new Set(current);
        if (value) next.add(id);
        else next.delete(id);
        return next;
      })}
      onChange={(patch) => editForm((current) => updateFormField(current, id, patch))}
      onAddCondition={() => editForm((current) => addCondition(current, id, newId()))}
      onRemove={() => {
        editForm((current) => removeFormField(current, id));
        setSelected(undefined);
      }} />;
  };
  // A new field always starts outside the groups, so palette fields cannot be dropped into one.
  const groupActive = dragging?.source === "canvas";
  const renderConditions = (row: string[]): ReactNode => form.conditions.map((condition) => {
    const shared = row.includes(condition.fieldId) &&
      config.fields.find((item) => item.id === condition.fieldId);
    return shared && <ConditionBlock key={condition.id} condition={condition}
      field={fieldOnForm(form, shared)} name={nameOf(shared.id)}
      onOptionsChange={(options) => editForm((current) => updateConditionOptions(current, condition.id, options))}
      onRemove={() => editForm((current) => releaseCondition(current, condition.id))}>
      {renderLayout(condition.layout, condition.id)}
    </ConditionBlock>;
  });
  const renderRow = (row: string[], location: FieldLocation, active: boolean) => <>
    <div className={styles.row}>
      {row.map((id, columnIndex) => <div className={styles.column} key={id}>
        <DropSlot location={{ ...location, columnIndex }} active={active} horizontal />
        {renderField(id)}
      </div>)}
      <DropSlot location={{ ...location, columnIndex: row.length }} active={active} horizontal />
    </div>
    {renderConditions(row)}
  </>;
  const renderGroup = (
    group: Extract<FormBlock, { kind: "group" }>, index: number, count: number, conditionId?: string,
  ) => (
    <section className={styles.group} aria-label={group.name || t("groupName")}>
      <div className={styles.groupHeader}>
        <DragHandle item={{ source: "group", groupId: group.id, name: group.name || t("groupName") }}
          label={t("dragGroup") + (group.name && " · " + group.name)} />
        <CommitInput label={t("groupName")} placeholder={t("groupName")} value={group.name} maxLength={100}
          autoFocus={group.id === newGroupId}
          onCommit={(name) => editForm((current) => renameFormGroup(current, group.id, name))} />
        <button className="icon-button" disabled={index === 0} aria-label={t("moveUp")}
          onClick={() => editForm((current) => moveFormBlock(current, index, -1, conditionId))}><ArrowUpIcon /></button>
        <button className="icon-button" disabled={index === count - 1} aria-label={t("moveDown")}
          onClick={() => editForm((current) => moveFormBlock(current, index, 1, conditionId))}><ArrowDownIcon /></button>
        <button className="secondary"
          onClick={() => editForm((current) => ungroupFormFields(current, group.id))}>{t("ungroup")}</button>
      </div>
      {group.rows.map((row, rowIndex) => <div key={row.join()}>
        <DropSlot location={{ conditionId, groupId: group.id, index: rowIndex }} active={groupActive} />
        {renderRow(row, { conditionId, groupId: group.id, index: rowIndex }, groupActive)}
      </div>)}
      <DropSlot location={{ conditionId, groupId: group.id, index: group.rows.length }} active={groupActive} />
    </section>
  );
  const renderLayout = (layout: FormBlock[], conditionId?: string): ReactNode => <>
    {layout.map((block, index) => (
      <Fragment key={block.kind === "group" ? block.id : block.fieldIds.join()}>
        <DropSlot location={{ conditionId, index }} active={!!dragging} />
        {block.kind === "group" ? renderGroup(block, index, layout.length, conditionId)
          // A group never shares a row with a field.
          : renderRow(block.fieldIds, { conditionId, index }, !!dragging && dragging.source !== "group")}
      </Fragment>
    ))}
    <DropSlot location={{ conditionId, index: layout.length }} active={!!dragging}
      hint={conditionId === undefined ? t("emptyFormHint") : layout.length ? undefined : t("emptyConditionHint")} />
  </>;

  return (
    <section className={styles.editor}>
      <div className={styles.heading}>
        <button className="secondary" onClick={onBack}><ArrowLeftIcon aria-hidden /> {t("forms")}</button>
        <div className={styles.actions}>
          <button className="secondary" onClick={() => {
            setValues(formDefaults(form));
            setSystem({ title: "", summary: "" });
            setPreview(!preview);
          }}><EyeOpenIcon aria-hidden /> {preview ? t("edit") : t("preview")}</button>
          <button className="secondary destructive" onClick={() => setDeleting(true)}>
            <TrashIcon aria-hidden /> {t("deleteForm")}
          </button>
        </div>
      </div>
      <DndContext sensors={sensors} collisionDetection={pointerWithin}
        onDragStart={({ active }) => {
          setDragging(active.data.current as DragItem);
          showImpact();
        }}
        onDragCancel={() => { setDragging(undefined); hideImpact(); }}
        onDragEnd={({ active, over }) => {
          const location = over?.data.current?.location as FieldLocation | undefined;
          const item = active.data.current as DragItem;
          if (location) {
            if (item.source === "group") {
              editForm((current) => placeFormGroup(current, item.groupId, location));
            } else {
              editForm((current) => placeFormField(current, item.fieldId, location));
              setSelected(item.fieldId);
            }
          }
          setDragging(undefined);
          hideImpact();
        }}>
        <div className={preview ? styles.previewLayout : styles.workspace}>
          <div className={styles.canvas}>
            <header className={styles.canvasHeader} style={{ borderTopColor: color }}>
              {preview ? <><span className="subtle">{type?.name}</span><h2>{form.name}</h2></> : <>
                <div className={styles.titleLabel}>
                  <span>{t("types")}</span>
                  <Choice label={t("types")} externalLabel className={styles.typeChoice} value={form.typeId} options={typeOptions(config.types)}
                    onChange={(typeId) => editForm((current) => ({ ...current, typeId }))} />
                </div>
                <div className={styles.titleLabel}>
                  <span className="inline-flex items-center gap-2">
                    {t("formName")}
                    {savingFormIds.includes(form.id) && <ConfigurationSavingIndicator />}
                  </span>
                  <CommitInput label={t("formName")} value={form.name} maxLength={100} required
                    onFocus={showImpact} onBlur={hideImpact}
                    onCommit={(name) => editForm((current) => ({ ...current, name }))} />
                </div>
              </>}
              <p>{t(preview ? "formPreviewDescription" : "formCanvasDescription")}</p>
            </header>
            {preview ? (
              <ConfiguredFields config={config} form={form} values={values} people={[]} system={system}
                onSystemChange={(patch) => setSystem((current) => ({ ...current, ...patch }))}
                onChange={(id, value) => setValues((current) => ({ ...current, [id]: value }))} />
            ) : <>
              <div className={styles.selectionBar} role="toolbar" aria-label={t("groupFields")}>
                <span aria-live="polite">{grouping ? t("selectedFields", { count: grouping }) : t("selectFieldsHint")}</span>
                <button className="secondary" disabled={!grouping} onClick={() => {
                  const id = newId();
                  editForm((current) => groupFormFields(current, checked, id));
                  setNewGroupId(id);
                  setChecked(new Set());
                }}><GroupIcon aria-hidden /> {t("groupFields")}</button>
                {grouping > 0 && <button className="secondary" onClick={() => setChecked(new Set())}>
                  {t("clearSelection")}
                </button>}
              </div>
              <div className={styles.blocks}>{renderLayout(form.layout)}</div>
            </>}
          </div>
          {!preview && <aside className={styles.palette}>
            <h3>{t("fields")}</h3>
            <p>{t("dragFieldsDescription")}</p>
            <div className={styles.fieldList}>
              {available.map((item) => (
                <PaletteField key={item.id} field={item} selected={selected === item.id}
                  onTypeChange={(next) => changeFieldType(item.id, next)}
                  onSelect={() => setSelected(item.id)}
                  onAdd={() => append(item.id)} />
              ))}
            </div>
            {!available.length && <p>{t(config.fields.length ? "allFieldsPlaced" : "noCustomFields")}</p>}
            <button className="primary" onClick={() => setCreatingField(true)}>
              <PlusIcon aria-hidden /> {t("addField")}
            </button>
            {selectedField && <FieldProperties field={selectedField}
              onChange={(patch) => editField(selectedField.id, patch)} />}
          </aside>}
        </div>
        <DragOverlay>{dragging && <div className={styles.dragLabel}>{dragging.source === "group" ? dragging.name : nameOf(dragging.fieldId)}</div>}</DragOverlay>
      </DndContext>
      {creatingField && <CreateField close={() => setCreatingField(false)} create={(item) => {
        update((draft) => { draft.fields.push(item); });
        setSelected(item.id);
        setCreatingField(false);
      }} />}
      {deleting && <Modal title={t("deleteForm")} alert close={() => setDeleting(false)}>
        <p>{t("confirmDeleteForm", { name: form.name })}</p>
        <div className="flex justify-end gap-2">
          <button className="secondary" onClick={() => setDeleting(false)}>{t("cancel")}</button>
          <button className="secondary destructive" onClick={() => {
            update((draft) => { draft.forms = draft.forms.filter((item) => item.id !== form.id); });
            onBack();
          }}>{t("remove")}</button>
        </div>
      </Modal>}
    </section>
  );
}

function DropSlot({ location, active, horizontal = false, hint }: {
  location: FieldLocation; active: boolean; horizontal?: boolean; hint?: string;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: "drop:" + JSON.stringify(location), data: { location }, disabled: !active,
  });
  return <div ref={setNodeRef} aria-hidden className={[
    horizontal ? styles.columnDrop : styles.rowDrop,
    active ? styles.dropActive : "", isOver ? styles.dropOver : "", hint ? styles.emptyDrop : "",
  ].join(" ")}>{hint}</div>;
}

function DragHandle({ item, label }: { item: DragItem; label: string }) {
  const { attributes, listeners, setNodeRef } = useDraggable({
    id: item.source + ":" + (item.source === "group" ? item.groupId : item.fieldId), data: item,
  });
  return <button ref={setNodeRef} className={styles.handle} {...attributes} {...listeners}
    aria-label={label}><DragHandleDots2Icon aria-hidden /></button>;
}

function PaletteField({ field, selected, onSelect, onAdd, onTypeChange }: {
  field: CustomField; selected: boolean; onSelect: () => void; onAdd: () => void;
  onTypeChange: (type: CustomField["type"]) => void;
}) {
  const { t } = useConfigurationEditor();
  const name = fieldName(field, t);
  return <div className={styles.paletteField} data-selected={selected}>
    <DragHandle item={{ source: "palette", fieldId: field.id }} label={t("dragField") + " · " + name} />
    <FieldTypePicker value={field.type} fieldId={field.id} onChange={onTypeChange} />
    <button className={styles.fieldName} onClick={onSelect}>{name}</button>
    <button className="icon-button" aria-label={t("placeField") + " · " + name}
      onClick={onAdd}><PlusIcon /></button>
  </div>;
}

/** Everything except the name and type of the field belongs to this form. */
function CanvasField({
  settings, field, name, selected, checked, onSelect, onCheck, onChange, onAddCondition, onRemove,
}: {
  settings: FormField;
  /** With the options of this form. Missing for the title and summary. */
  field?: CustomField;
  name: string;
  selected: boolean;
  checked: boolean;
  onSelect: () => void;
  onCheck: (checked: boolean) => void;
  onChange: (patch: Partial<Omit<FormField, "fieldId">>) => void;
  onAddCondition: () => void;
  onRemove: () => void;
}) {
  const { t } = useConfigurationEditor();
  const priorities = useFieldOptions();
  const isPriority = settings.fieldId === PRIORITY_FIELD_ID;
  const isSystem = systemFieldIds.includes(settings.fieldId);
  const isTitle = settings.fieldId === TITLE_FIELD_ID;
  const labelled = (text: string): ReactNode => <span className="sr-only">{text + " · " + name}</span>;
  return <article className={styles.canvasField} data-selected={selected} aria-label={name} onFocusCapture={onSelect}>
    <div className={styles.fieldGrip}>
      <Check label={labelled(t("selectField"))} checked={checked} onChange={onCheck} />
      <DragHandle item={{ source: "canvas", fieldId: settings.fieldId }} label={t("dragField") + " · " + name} />
    </div>
    <div className={styles.fieldBody}>
      <div className={styles.fieldHeader}>
        <FieldTypeIcon type={field?.type ?? (isTitle ? "text" : "textarea")} />
        <CommitInput label={t("fieldTitle") + " · " + name} className={styles.fieldTitleInput} maxLength={100}
          value={settings.title || name}
          onCommit={(title) => onChange({ title: title === name ? "" : title })} />
      </div>
      <CommitInput label={t("fieldSubtitle") + " · " + name} placeholder={t("fieldSubtitle")} maxLength={500}
        value={settings.subtitle} onCommit={(subtitle) => onChange({ subtitle })} />
      {field && supportsDefault(field.type)
        ? <DefaultValueField key={field.type} field={field} name={name} value={settings.defaultValue}
          onCommit={(defaultValue) => onChange({
            defaultValue, readOnly: settings.readOnly && !isEmptyValue(defaultValue),
          })} />
        : <FieldPreview type={field?.type ?? (isTitle ? "text" : "textarea")} options={field?.options ?? []} />}
      {field && isPriority && <ul className={styles.optionList} aria-label={t("choices") + " · " + name}>
        {priorities(field).map((option) => <li key={option.value} className={styles.optionLabel}>
          {"icon" in option && option.icon}{option.label}
        </li>)}
      </ul>}
      {field && !isPriority && ["radio", "select", "multiSelect"].includes(field.type) &&
        <OptionsEditor key={field.id} options={field.options} onCommit={(options) => onChange({ options })} />}
      {field && supportsDefault(field.type) && isEmptyValue(settings.defaultValue) &&
        <small className="subtle">{t("readOnlyNeedsDefault")}</small>}
      {field?.type === "select" && !field.options.length &&
        <small className="subtle">{t("conditionNeedsOptions")}</small>}
      <footer className={styles.fieldFooter}>
        <Check label={t("required")} checked={isRequiredFormField(settings)} disabled={isSystem}
          onChange={(required) => onChange({ required })} />
        {field && supportsDefault(field.type) &&
          <Check label={t("readOnly")} checked={settings.readOnly} disabled={isEmptyValue(settings.defaultValue)}
            onChange={(readOnly) => onChange({ readOnly })} />}
        {field?.type === "select" && <button type="button" className={styles.addCondition}
          aria-label={t("addCondition") + " · " + name} disabled={!field.options.length}
          onClick={onAddCondition}>{t("addCondition")}</button>}
        {!isSystem && <button type="button" className="icon-button" aria-label={t("remove") + " · " + name}
          onClick={onRemove}><TrashIcon /></button>}
      </footer>
    </div>
  </article>;
}

function OptionsEditor({ options, onCommit }: { options: string[]; onCommit: (options: string[]) => void }) {
  const { t } = useConfigurationEditor();
  const [text, setText] = useState(options.join("\n"));
  return <label className={styles.titleLabel}>
    <span>{t("options")}</span>
    <textarea rows={3} value={text} onChange={(event) => setText(event.target.value)}
      onBlur={() => onCommit(uniqueLines(text).map((option) => option.slice(0, 100)))} />
    <small className="subtle">{t("formOptionsNotice")}</small>
  </label>;
}

function FieldProperties({ field, onChange }: {
  field: CustomField;
  onChange: (patch: Partial<CustomField>) => void;
}) {
  const { t } = useConfigurationEditor();
  return <section className={styles.properties}>
    <InlineName target={{ kind: "field", id: field.id }} value={fieldName(field, t)}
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
      create(newCustomField(newId(), name.trim(), type));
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
