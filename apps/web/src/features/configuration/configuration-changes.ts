import type { TaskConfiguration } from "@colen/shared";

const sections = ["types", "fields", "statuses", "forms"] as const;
export type ConfigurationChange = {
  section: (typeof sections)[number] | "workflow";
  action: "added" | "changed" | "removed";
  name: string;
};

const same = (left: unknown, right: unknown) => JSON.stringify(left) === JSON.stringify(right);

/** What the draft changes compared with the applied configuration. */
export function configurationChanges(
  active: TaskConfiguration,
  draft: TaskConfiguration,
): ConfigurationChange[] {
  const changes: ConfigurationChange[] = [];
  for (const section of sections) {
    const before = new Map<string, { id: string; name: string }>(
      active[section].map((item) => [item.id, item]),
    );
    for (const item of draft[section]) {
      const old = before.get(item.id);
      before.delete(item.id);
      if (!old) changes.push({ section, action: "added", name: item.name });
      else if (section === "types") {
        const previous = active.types.find((type) => type.id === item.id)!;
        const next = draft.types.find((type) => type.id === item.id)!;
        if (!same({ ...previous, workflow: null }, { ...next, workflow: null }))
          changes.push({ section, action: "changed", name: item.name });
        if (!same(previous.workflow, next.workflow))
          changes.push({ section: "workflow", action: "changed", name: item.name });
      } else if (!same(old, item)) changes.push({ section, action: "changed", name: item.name });
    }
    for (const old of before.values())
      changes.push({ section, action: "removed", name: old.name });
  }
  return changes;
}
