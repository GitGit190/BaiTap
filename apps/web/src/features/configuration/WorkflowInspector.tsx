"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  ArrowRightIcon, ChevronRightIcon, Cross2Icon, PlayIcon, TrashIcon,
} from "@radix-ui/react-icons";
import {
  fieldOnAnyForm,
  transitionActors,
  withoutStatus,
  workflowStatusIds,
  type ConfigStatus,
  type Person,
  type TaskConfiguration,
  type TaskWorkflow,
  type WorkflowTransition,
} from "@colen/shared";
import { Check, Choice } from "@/components/ui/Controls";
import { fieldName } from "./builtin-fields";
import { newId } from "./ConfigurationProvider";
import { RuleEditor, useRuleText } from "./RuleEditor";
import { canConnect, connectStatuses } from "./workflow-layout";
import styles from "./workflow.module.css";

export type Selection = { kind: "status" | "transition"; id: string };

type Props = {
  config: TaskConfiguration;
  workflow: TaskWorkflow;
  people: Person[];
  onSelect: (selection?: Selection) => void;
  /** Missing when the workflow can only be read. */
  onChange?: (workflow: TaskWorkflow) => void;
};

/** The settings of the selected status or transition, or every transition when nothing is selected. */
export function WorkflowInspector({ selection, ...props }: Props & { selection?: Selection }) {
  const status = selection?.kind === "status" &&
    props.config.statuses.find((item) => item.id === selection.id);
  const edge = selection?.kind === "transition" &&
    props.workflow.transitions.find((item) => item.id === selection.id);
  return (
    <aside className={styles.inspector}>
      {edge ? <TransitionSettings key={edge.id} edge={edge} {...props} />
        : status ? <StatusSettings key={status.id} status={status} {...props} />
          : <TransitionList {...props} />}
    </aside>
  );
}

function StatusName({ status }: { status?: ConfigStatus }) {
  return (
    <span className={styles.statusName}>
      <span className={styles.dot} style={{ backgroundColor: status?.color }} aria-hidden />
      <span>{status?.name ?? "—"}</span>
    </span>
  );
}

function TransitionRow({ edge, config, onSelect }: Pick<Props, "config" | "onSelect"> & { edge: WorkflowTransition }) {
  const t = useTranslations("configuration");
  const statusOf = (id: string) => config.statuses.find((item) => item.id === id);
  return (
    <button type="button" className={styles.transitionRow}
      aria-label={t("transition") + " · " + statusOf(edge.from)?.name + " → " + statusOf(edge.to)?.name}
      onClick={() => onSelect({ kind: "transition", id: edge.id })}>
      <StatusName status={statusOf(edge.from)} />
      <ArrowRightIcon aria-hidden />
      <StatusName status={statusOf(edge.to)} />
      <ChevronRightIcon aria-hidden className={styles.chevron} />
    </button>
  );
}

function TransitionList({ config, workflow, onSelect, onChange }: Props) {
  const t = useTranslations("configuration");
  return <>
    <header className={styles.inspectorHeader}><h3>{t("transitions")}</h3>
      <span className={styles.count}>{workflow.transitions.length}</span></header>
    <p className="subtle">{t(onChange ? "workflowHint" : "workflowReadHint")}</p>
    <div className={styles.transitionList}>
      {workflow.transitions.map((edge) =>
        <TransitionRow key={edge.id} edge={edge} config={config} onSelect={onSelect} />)}
    </div>
    {!workflow.transitions.length && <p>{t("noTransitions")}</p>}
  </>;
}

function StatusSettings({ status, config, workflow, onSelect, onChange }: Props & { status: ConfigStatus }) {
  const t = useTranslations("configuration");
  const initial = workflow.initialStatusId === status.id;
  const outgoing = workflow.transitions.filter((edge) => edge.from === status.id);
  const incoming = workflow.transitions.filter((edge) => edge.to === status.id);
  const targets = config.statuses.filter((item) =>
    workflowStatusIds(workflow).includes(item.id) && canConnect(workflow, status.id, item.id));
  return <>
    <header className={styles.inspectorHeader}>
      <h3><StatusName status={status} /></h3>
      <button type="button" className="icon-button" aria-label={t("closePanel")} onClick={() => onSelect()}><Cross2Icon /></button>
    </header>
    <p className="subtle">{t(status.category)}</p>
    {initial
      ? <p className={styles.initialNote}><PlayIcon aria-hidden /> {t("initialHint")}</p>
      : onChange && <button type="button" className="secondary"
        onClick={() => onChange({ ...workflow, initialStatusId: status.id })}>
        <PlayIcon aria-hidden /> {t("setInitial")}
      </button>}
    <section className={styles.block}>
      <h4>{t("outgoing")}</h4>
      {outgoing.map((edge) => <TransitionRow key={edge.id} edge={edge} config={config} onSelect={onSelect} />)}
      {!outgoing.length && <p className="subtle">{t("noOutgoing")}</p>}
      {onChange && targets.length > 0 && (
        <Choice key={outgoing.length} label={t("addTransitionTo")} externalLabel value="" placeholder={t("addTransitionTo")}
          options={targets.map((item) => ({ value: item.id, label: item.name }))}
          onChange={(to) => {
            const id = newId();
            onChange(connectStatuses(workflow, id, status.id, to));
            onSelect({ kind: "transition", id });
          }} />
      )}
    </section>
    {incoming.length > 0 && <section className={styles.block}>
      <h4>{t("incoming")}</h4>
      {incoming.map((edge) => <TransitionRow key={edge.id} edge={edge} config={config} onSelect={onSelect} />)}
    </section>}
    {onChange && <>
      <button type="button" className="secondary destructive" disabled={initial} onClick={() => {
        onChange(withoutStatus(workflow, status.id));
        onSelect();
      }}><TrashIcon aria-hidden /> {t("removeFromWorkflow")}</button>
      {initial && <small className="subtle">{t("initialLocked")}</small>}
    </>}
  </>;
}

function TransitionSettings({ edge, config, workflow, people, onSelect, onChange }: Props & { edge: WorkflowTransition }) {
  const t = useTranslations("configuration");
  const fields = config.fields.map((field) => fieldOnAnyForm(config, field));
  const describe = useRuleText(fields, people);
  const [search, setSearch] = useState("");
  const statusOf = (id: string) => config.statuses.find((item) => item.id === id);
  const change = (patch: Partial<WorkflowTransition>) => onChange?.({
    ...workflow,
    transitions: workflow.transitions.map((item) => (item.id === edge.id ? { ...item, ...patch } : item)),
  });
  const toggle = (list: string[], id: string, checked: boolean) =>
    checked ? [...list, id] : list.filter((item) => item !== id);
  const found = people.filter((person) =>
    edge.actorIds.includes(person.id) || person.displayName.toLowerCase().includes(search.trim().toLowerCase()));
  return <>
    <header className={styles.inspectorHeader}>
      <h3>{t("transition")}</h3>
      <button type="button" className="icon-button" aria-label={t("closePanel")} onClick={() => onSelect()}><Cross2Icon /></button>
    </header>
    <div className={styles.route}>
      <StatusName status={statusOf(edge.from)} /><ArrowRightIcon aria-hidden /><StatusName status={statusOf(edge.to)} />
    </div>
    <section className={styles.block}>
      <h4>{t("actor")}</h4>
      {onChange
        ? <Choice label={t("actor")} externalLabel value={edge.actor}
          options={transitionActors.map((value) => ({ value, label: t("actor_" + value) }))}
          onChange={(value) => change({ actor: value as WorkflowTransition["actor"] })} />
        : <p>{t("actor_" + edge.actor)}</p>}
      {edge.actor === "people" && (onChange ? <>
        {people.length > 8 && <input type="search" aria-label={t("findPeople")} placeholder={t("findPeople")}
          value={search} onChange={(event) => setSearch(event.target.value)} />}
        <div className={styles.checks} role="group" aria-label={t("actor_people")}>
          {found.map((person) => <Check key={person.id} label={person.displayName}
            checked={edge.actorIds.includes(person.id)}
            onChange={(checked) => change({ actorIds: toggle(edge.actorIds, person.id, checked) })} />)}
        </div>
        {!edge.actorIds.length && <small role="alert">{t("choosePeople")}</small>}
      </> : <p>{people.filter((person) => edge.actorIds.includes(person.id)).map((person) => person.displayName).join(", ")}</p>)}
    </section>
    <section className={styles.block}>
      <h4>{t("requiredOnTransition")}</h4>
      {onChange ? <>
        <p className="subtle">{t("requiredOnTransitionHint")}</p>
        <div className={styles.checks} role="group" aria-label={t("requiredOnTransition")}>
          {config.fields.map((field) => <Check key={field.id} label={fieldName(field, t)}
            checked={edge.requiredFieldIds.includes(field.id)}
            onChange={(checked) => change({ requiredFieldIds: toggle(edge.requiredFieldIds, field.id, checked) })} />)}
        </div>
        {!config.fields.length && <p className="subtle">{t("noCustomFields")}</p>}
      </> : <p>{config.fields.filter((field) => edge.requiredFieldIds.includes(field.id))
        .map((field) => fieldName(field, t)).join(", ") || t("none")}</p>}
    </section>
    <section className={styles.block}>
      <h4>{t("condition")}</h4>
      {onChange
        ? <RuleEditor label={t("transitionCondition")} rule={edge.condition} fields={fields} people={people}
          onChange={(condition) => change({ condition })} />
        : <p>{edge.condition ? describe(edge.condition) : t("always")}</p>}
    </section>
    {onChange && <button type="button" className="secondary destructive" onClick={() => {
      onChange({ ...workflow, transitions: workflow.transitions.filter((item) => item.id !== edge.id) });
      onSelect();
    }}><TrashIcon aria-hidden /> {t("removeTransition")}</button>}
  </>;
}
