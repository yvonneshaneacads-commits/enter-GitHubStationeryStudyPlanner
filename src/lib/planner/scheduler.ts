import { DAY_KEYS, addDays, dayKeyOf, diffDays, minutesToLabel, parseDay, weekKeyOf } from "./date.ts";
import type {
  DayKey,
  Deliverable,
  DeliverableStatus,
  ManualBlock,
  PlannedBlock,
  ScheduleStatus,
} from "./types.ts";

const DAY_START = 8 * 60;
const DAY_END = 22 * 60;
const PREFERRED_START = 17 * 60;
const SESSION_CAP = 90;

export interface CrunchResult {
  crunched: Set<string>;
  byWeek: Record<string, number>;
  collisionWeeks: Set<string>;
}

/** Two or more items whose due dates sit inside the same 48-hour window. */
export function findCrunch(items: { id: string; due: string }[], windowHours = 48): CrunchResult {
  const sorted = [...items].sort((a, b) => a.due.localeCompare(b.due));
  const crunched = new Set<string>();
  const collisionWeeks = new Set<string>();
  for (let index = 0; index < sorted.length; index += 1) {
    const group = [sorted[index]];
    for (let next = index + 1; next < sorted.length; next += 1) {
      const hours = (parseDay(sorted[next].due).getTime() - parseDay(sorted[index].due).getTime()) / 3_600_000;
      if (hours <= windowHours) group.push(sorted[next]);
      else break;
    }
    if (group.length >= 2) {
      for (const item of group) {
        crunched.add(item.id);
        collisionWeeks.add(weekKeyOf(item.due));
      }
    }
  }
  const byWeek: Record<string, number> = {};
  for (const item of sorted) {
    const key = weekKeyOf(item.due);
    byWeek[key] = (byWeek[key] ?? 0) + 1;
  }
  return { crunched, byWeek, collisionWeeks };
}

function manualMinutesByDate(blocks: ManualBlock[]): Record<string, number> {
  const map: Record<string, number> = {};
  for (const block of blocks) {
    map[block.date] = (map[block.date] ?? 0) + block.durationMin;
  }
  return map;
}

interface Interval {
  start: number;
  end: number;
}

function freeGaps(intervals: Interval[]): Interval[] {
  const sorted = [...intervals].sort((a, b) => a.start - b.start);
  const gaps: Interval[] = [];
  let cursor = DAY_START;
  for (const interval of sorted) {
    const start = Math.max(DAY_START, interval.start);
    if (start > cursor) gaps.push({ start: cursor, end: Math.min(start, DAY_END) });
    cursor = Math.max(cursor, Math.min(interval.end, DAY_END));
  }
  if (cursor < DAY_END) gaps.push({ start: cursor, end: DAY_END });
  return gaps.filter((gap) => gap.end - gap.start >= 30);
}

function placeInDay(intervals: Interval[], desired: number): { start: number; length: number } | null {
  const gaps = freeGaps(intervals);
  if (gaps.length === 0) return null;
  const startingAtPreferred = [...gaps].sort((a, b) => {
    const aDistance = Math.abs(a.start - PREFERRED_START);
    const bDistance = Math.abs(b.start - PREFERRED_START);
    return aDistance - bDistance;
  });
  const exact = startingAtPreferred.find((gap) => gap.end - gap.start >= desired);
  if (exact) {
    const start = Math.max(exact.start, Math.min(PREFERRED_START, exact.end - desired));
    return { start, length: desired };
  }
  const largest = [...gaps].sort((a, b) => b.end - b.start - (a.end - a.start))[0];
  const length = Math.min(desired, largest.end - largest.start);
  return length >= 30 ? { start: largest.start, length } : null;
}

export interface ScheduleInput {
  deliverables: Deliverable[];
  today: string;
  availability: Record<DayKey, number>;
  manualBlocks: ManualBlock[];
  crunchIds?: Set<string>;
  horizonDays?: number;
}

export interface ScheduleResult {
  blocks: PlannedBlock[];
  statuses: Record<string, DeliverableStatus>;
}

export const STATUS_META: Record<ScheduleStatus, { label: string; tone: string }> = {
  done: { label: "Done", tone: "done" },
  ontrack: { label: "On track", tone: "green" },
  start: { label: "Start soon", tone: "yellow" },
  deficit: { label: "Time deficit", tone: "red" },
};

/**
 * Lays study blocks backwards from each due date and compares the required
 * minutes with the open capacity in the user's weekly availability.
 */
export function scheduleDeliverables({
  deliverables,
  today,
  availability,
  manualBlocks,
  crunchIds = new Set<string>(),
  horizonDays = 365,
}: ScheduleInput): ScheduleResult {
  const manualMinutes = manualMinutesByDate(manualBlocks);
  const capacity: Record<string, number> = {};
  const intervals: Record<string, Interval[]> = {};
  for (let offset = 0; offset <= horizonDays; offset += 1) {
    const date = addDays(today, offset);
    const base = Math.max(0, (availability[dayKeyOf(date)] ?? 0) * 60 - (manualMinutes[date] ?? 0));
    capacity[date] = base;
    intervals[date] = manualBlocks
      .filter((block) => block.date === date)
      .map((block) => ({ start: block.startMin, end: block.startMin + block.durationMin }));
  }

  const blocks: PlannedBlock[] = [];
  const statuses: Record<string, DeliverableStatus> = {};
  const open = deliverables
    .filter((item) => !item.done)
    .sort((a, b) => a.due.localeCompare(b.due) || a.id.localeCompare(b.id));

  for (const item of open) {
    const neededMinutes = Math.max(0, Math.round(item.estHours * 60));
    if (neededMinutes === 0) {
      statuses[item.id] = {
        status: "ontrack",
        label: STATUS_META.ontrack.label,
        detail: "No time estimate yet — add hours to get a readiness check.",
        neededMinutes: 0,
        scheduledMinutes: 0,
      };
      continue;
    }
    const frontLoad = crunchIds.has(item.id) ? 14 : 7;
    const frontWindow = addDays(item.due, -frontLoad);
    const windowStart = frontWindow > today ? frontWindow : today;
    const lastDay = addDays(item.due, -1);
    let remaining = neededMinutes;
    const itemBlocks: PlannedBlock[] = [];

    if (lastDay >= windowStart) {
      let day = windowStart;
      while (remaining > 0 && day <= lastDay) {
        while (remaining > 0 && (capacity[day] ?? 0) >= 30) {
          const desired = Math.min(remaining, capacity[day], SESSION_CAP);
          const placed = placeInDay(intervals[day] ?? [], desired);
          if (!placed) break;
          const block: PlannedBlock = {
            id: `auto-${item.id}-${day}-${itemBlocks.length}`,
            deliverableId: item.id,
            courseId: item.courseId,
            title: item.title,
            date: day,
            startMin: placed.start,
            durationMin: placed.length,
            auto: true,
          };
          itemBlocks.push(block);
          blocks.push(block);
          intervals[day] = [...(intervals[day] ?? []), { start: placed.start, end: placed.start + placed.length }];
          capacity[day] -= placed.length;
          remaining -= placed.length;
          if (placed.length < desired) break;
        }
        day = addDays(day, 1);
      }
    }

    const scheduledMinutes = neededMinutes - remaining;
    const earliestStart = itemBlocks.map((block) => block.date).sort()[0];
    const windowCapacity = Array.from({ length: Math.max(0, diffDays(windowStart, item.due)) }, (_, index) =>
      capacity[addDays(windowStart, index)] ?? 0,
    ).reduce((total, value) => total + value, 0);
    const utilisation = windowCapacity > 0 ? scheduledMinutes / (windowCapacity + scheduledMinutes) : 1;

    let status: ScheduleStatus;
    let detail: string;
    if (remaining > 0) {
      status = "deficit";
      detail = `${minutesToLabel(remaining)} short before ${item.title === "" ? "the deadline" : formatDue(item.due)}. Open more study hours or lower the estimate.`;
    } else if (earliestStart && diffDays(today, earliestStart) <= 2) {
      status = "start";
      detail = `Start now — the first block lands on ${formatDue(earliestStart)}.`;
    } else if (utilisation >= 0.72) {
      status = "start";
      detail = `Tight week ahead — ${Math.round(utilisation * 100)}% of open time is booked.`;
    } else {
      status = "ontrack";
      detail = earliestStart
        ? `First block ${formatDue(earliestStart)}, ${minutesToLabel(neededMinutes)} planned.`
        : "Waiting for an open slot.";
    }
    statuses[item.id] = {
      status,
      label: STATUS_META[status].label,
      detail,
      neededMinutes,
      scheduledMinutes,
      earliestStart,
    };
  }

  return { blocks: blocks.sort((a, b) => a.date.localeCompare(b.date) || a.startMin - b.startMin), statuses };
}

function formatDue(iso: string): string {
  return parseDay(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function availabilityHours(availability: Record<DayKey, number>): number {
  return DAY_KEYS.reduce((total, key) => total + (availability[key] ?? 0), 0);
}

export function findWeekRisk(
  week: string[],
  statuses: Record<string, DeliverableStatus>,
  deliverables: Deliverable[],
): number {
  return deliverables.filter((item) => week.includes(item.due) && statuses[item.id]?.status === "deficit").length;
}
