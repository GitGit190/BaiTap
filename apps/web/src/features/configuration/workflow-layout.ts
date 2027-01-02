import {
  newTransition,
  workflowStatusIds,
  type ConfigStatus,
  type TaskWorkflow,
} from "@colen/shared";

export type Point = { x: number; y: number };
export type Box = Point & { width: number; height: number };

const COLUMN = 260;
const ROW = 130;
const categories = ["todo", "progress", "done"] as const;

/** Places the statuses of a workflow in reading order, one column per step. */
export function arrangeWorkflow(workflow: TaskWorkflow, statuses: ConfigStatus[]): TaskWorkflow {
  const used = new Set(workflowStatusIds(workflow));
  const positions: TaskWorkflow["positions"] = {};
  let column = 0;
  for (const category of categories) {
    const group = statuses.filter((item) => used.has(item.id) && item.category === category);
    // Steps in progress follow each other, alternatives to start or finish are stacked.
    group.forEach((status, index) => {
      const step = category === "progress" ? index : 0;
      const row = category === "progress" ? 0 : index;
      positions[status.id] = { x: (column + step) * COLUMN, y: row * ROW };
    });
    if (group.length) column += category === "progress" ? group.length : 1;
  }
  return { ...workflow, positions };
}

/** Adds a status to the diagram, below the others unless a position is given. */
export function addWorkflowStatus(workflow: TaskWorkflow, statusId: string, position?: Point): TaskWorkflow {
  if (workflow.positions[statusId]) return workflow;
  const placed = Object.values(workflow.positions);
  return {
    ...workflow,
    positions: {
      ...workflow.positions,
      [statusId]: position ?? {
        x: placed.length ? Math.min(...placed.map((item) => item.x)) : 0,
        y: placed.length ? Math.max(...placed.map((item) => item.y)) + ROW : 0,
      },
    },
  };
}

export const canConnect = (workflow: TaskWorkflow, from?: string | null, to?: string | null): boolean =>
  !!from && !!to && from !== to &&
  !workflow.transitions.some((edge) => edge.from === from && edge.to === to);

export function connectStatuses(workflow: TaskWorkflow, id: string, from: string, to: string): TaskWorkflow {
  return canConnect(workflow, from, to)
    ? { ...workflow, transitions: [...workflow.transitions, newTransition(id, from, to)] }
    : workflow;
}

const center = (box: Box): Point => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 });

/** Where the line from the middle of a box towards a point leaves the box. */
function borderPoint(box: Box, towards: Point, gap: number): Point {
  const middle = center(box);
  const dx = towards.x - middle.x, dy = towards.y - middle.y;
  const scale = Math.min(
    dx ? (box.width / 2 + gap) / Math.abs(dx) : Infinity,
    dy ? (box.height / 2 + gap) / Math.abs(dy) : Infinity,
  );
  return Number.isFinite(scale) ? { x: middle.x + dx * scale, y: middle.y + dy * scale } : middle;
}

/**
 * A curve between two statuses. It bends to its own side, so a transition and the
 * one back stay apart, and long ones pass beside the statuses in between.
 */
export function transitionCurve(from: Box, to: Box, hasReverse: boolean) {
  const start = center(from), end = center(to);
  const dx = end.x - start.x, dy = end.y - start.y;
  const distance = Math.hypot(dx, dy) || 1;
  const bend = distance > COLUMN * 1.3 ? distance * 0.3 : hasReverse ? 44 : 0;
  const control = {
    x: (start.x + end.x) / 2 + (dy / distance) * bend,
    y: (start.y + end.y) / 2 - (dx / distance) * bend,
  };
  const a = borderPoint(from, control, 2), b = borderPoint(to, control, 6);
  // On a short arrow the label sits beside the line instead of covering it.
  const aside = Math.hypot(b.x - a.x, b.y - a.y) < 90 ? 34 : 0;
  return {
    path: `M ${a.x} ${a.y} Q ${control.x} ${control.y} ${b.x} ${b.y}`,
    label: {
      x: (a.x + 2 * control.x + b.x) / 4 + (dy / distance) * aside,
      y: (a.y + 2 * control.y + b.y) / 4 - (dx / distance) * aside,
    },
  };
}
