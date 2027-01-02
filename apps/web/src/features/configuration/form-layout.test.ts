import { describe, expect, it } from "vitest";
import {
  configurationIssues,
  legacyConfiguration,
  newCustomField,
  newFormField,
  newTaskForm,
  SUMMARY_FIELD_ID as summary,
  TITLE_FIELD_ID as title,
  type FormBlock,
  type TaskForm,
} from "@colen/shared";
import {
  addCondition,
  appendFormField,
  groupFormFields,
  moveFormBlock,
  placeFormField,
  placeFormGroup,
  removeFormField,
  ungroupFormFields,
  updateConditionOptions,
  updateFormField,
} from "./form-layout";

const row = (...fieldIds: string[]): FormBlock => ({ kind: "row", fieldIds });
const group = (id: string, ...rows: string[][]): FormBlock => ({ kind: "group", id, name: "", rows });

function formWith(...layout: FormBlock[]): TaskForm {
  const form = newTaskForm("form", "Form", "task");
  const ids = layout.flatMap((block) => block.kind === "row" ? block.fieldIds : block.rows.flat());
  return {
    ...form,
    fields: [...form.fields, ...ids.map((id) => ({ ...newFormField(id), options: ["yes", "no"] }))],
    layout: [...form.layout, ...layout],
  };
}

/** Layout after the title and summary rows every form starts with. */
const custom = (form: TaskForm) => form.layout.slice(2);

function expectValid(form: TaskForm) {
  const config = legacyConfiguration();
  config.fields = form.fields
    .filter((field) => field.fieldId !== title && field.fieldId !== summary)
    .map(({ fieldId }) => newCustomField(fieldId, fieldId, "select", ["yes", "no"]));
  config.forms = [form];
  expect(configurationIssues(config)).toEqual([]);
}

describe("form layout", () => {
  it("adds new fields outside every group", () => {
    const form = appendFormField(formWith(group("g", ["a"])), "b");
    expect(custom(form)).toEqual([group("g", ["a"]), row("b")]);
    expectValid(form);
  });

  it("moves a field between columns without duplicating it", () => {
    const form = formWith(row("a", "b"), row("c"));
    const next = placeFormField(form, "b", { index: 2, columnIndex: 0 });
    expect(custom(next)).toEqual([row("b", "a"), row("c")]);
    expect(custom(form)).toEqual([row("a", "b"), row("c")]);
    expectValid(next);
  });

  it("moves fields in and out of a group and removes the group once empty", () => {
    const form = formWith(row("a"), group("g", ["b"]));
    const inside = placeFormField(form, "a", { groupId: "g", index: 0, columnIndex: 1 });
    expect(custom(inside)).toEqual([group("g", ["b", "a"])]);
    const outside = placeFormField(form, "b", { index: 2 });
    expect(custom(outside)).toEqual([row("b"), row("a")]);
    expectValid(outside);
  });

  it("keeps the form when a row is full", () => {
    const form = formWith(row("a", "b", "c", "d"));
    expect(placeFormField(form, "e", { index: 2, columnIndex: 2 })).toBe(form);
  });

  it("groups the selected fields and restores them when ungrouped", () => {
    const form = formWith(row("a", "b"), row("c"), row("d"));
    const grouped = groupFormFields(form, new Set(["d", "a", "b"]), "g");
    expect(custom(grouped)).toEqual([group("g", ["a", "b"], ["d"]), row("c")]);
    expectValid(grouped);
    expect(custom(ungroupFormFields(grouped, "g"))).toEqual([row("a", "b"), row("d"), row("c")]);
  });

  it("removes custom fields but never the title and summary", () => {
    const form = formWith(row("a"));
    const next = removeFormField(form, "a");
    expect(custom(next)).toEqual([]);
    expect(next.fields.map((field) => field.fieldId)).toEqual([title, summary]);
    expect(removeFormField(form, title)).toBe(form);
    expect(removeFormField(form, summary)).toBe(form);
  });

  it("moves fields and groups into a condition and back", () => {
    const start = addCondition(formWith(row("a"), row("b"), group("g", ["c"], ["d"])), "a", "when");
    const empty = updateConditionOptions(start, "when", ["yes"]);
    const withField = placeFormField(empty, "b", { conditionId: "when", index: 0 });
    expect(custom(withField)).toEqual([row("a"), group("g", ["c"], ["d"])]);
    const both = placeFormGroup(withField, "g", { conditionId: "when", index: 1 });
    expect(custom(both)).toEqual([row("a")]);
    expect(both.conditions[0].layout).toEqual([row("b"), group("g", ["c"], ["d"])]);
    expectValid(both);
    const swapped = moveFormBlock(both, 1, -1, "when");
    expect(swapped.conditions[0].layout).toEqual([group("g", ["c"], ["d"]), row("b")]);
    const outside = placeFormGroup(both, "g", { index: 2 });
    expect(custom(outside)).toEqual([group("g", ["c"], ["d"]), row("a")]);
    expectValid(outside);
  });

  it("never lets a field depend on itself or hides the title", () => {
    let form = addCondition(formWith(row("a"), group("g", ["b"])), "a", "first");
    form = placeFormGroup(form, "g", { conditionId: "first", index: 0 });
    form = addCondition(form, "b", "second");
    expect(placeFormField(form, "a", { conditionId: "first", index: 0 })).toBe(form);
    expect(placeFormField(form, "a", { conditionId: "second", index: 0 })).toBe(form);
    expect(placeFormGroup(form, "g", { conditionId: "second", index: 0 })).toBe(form);
    expect(placeFormField(form, title, { conditionId: "first", index: 0 })).toBe(form);
  });

  it("keeps the conditional fields when their select leaves the form", () => {
    let form = addCondition(formWith(row("a"), row("b"), row("c")), "a", "when");
    form = updateConditionOptions(placeFormField(form, "b", { conditionId: "when", index: 0 }), "when", ["no"]);
    const next = removeFormField(form, "a");
    expect(custom(next)).toEqual([row("b"), row("c")]);
    expect(next.conditions).toEqual([]);
    expectValid(next);
  });

  it("groups fields from inside and outside a condition", () => {
    let form = addCondition(formWith(row("a"), row("b"), row("c")), "a", "when");
    form = updateConditionOptions(placeFormField(form, "b", { conditionId: "when", index: 0 }), "when", ["yes"]);
    const next = groupFormFields(form, new Set(["b", "c"]), "g");
    expect(next.conditions[0].layout).toEqual([group("g", ["b"], ["c"])]);
    expect(custom(next)).toEqual([row("a")]);
    expectValid(next);
  });

  it("moves blocks and edits the settings of one field", () => {
    const form = formWith(row("a"), row("b"));
    expect(custom(moveFormBlock(form, 3, -1))).toEqual([row("b"), row("a")]);
    expect(moveFormBlock(form, 0, -1)).toBe(form);
    const next = updateFormField(form, "a", { title: "New", required: true });
    expect(next.fields.find((field) => field.fieldId === "a")).toEqual({
      fieldId: "a", title: "New", subtitle: "", required: true, options: ["yes", "no"], defaultValue: null, readOnly: false,
    });
  });
});
