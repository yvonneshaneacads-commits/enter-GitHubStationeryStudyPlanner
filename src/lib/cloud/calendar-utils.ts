import { format } from "date-fns";
import { addDays, parseDay, todayIso } from "../planner/date";
import type { PlannerData } from "../planner/types";
import type { GoogleCalendarSource, GoogleEvent } from "./calendar-api";

export interface PlannerPushItem {
  kind: "block" | "deadline";
  id: string;
  title: string;
  description: string;
  allDay: boolean;
  startDate?: string;
  endDate?: string;
  startDateTime?: string;
  endDateTime?: string;
}

export function eventDate(event: GoogleEvent): string {
  if (event.allDay) return event.start.slice(0, 10);
  const date = new Date(event.start);
  if (Number.isNaN(date.getTime())) return event.start.slice(0, 10);
  return format(date, "yyyy-MM-dd");
}

export function eventTimeLabel(event: GoogleEvent): string {
  if (event.allDay) return "All day";
  const start = new Date(event.start);
  if (Number.isNaN(start.getTime())) return "";
  const end = new Date(event.end);
  if (Number.isNaN(end.getTime())) return format(start, "h:mm a");
  return `${format(start, "h:mm a")} – ${format(end, "h:mm a")}`;
}

export function eventSortValue(event: GoogleEvent): string {
  if (event.allDay) return `${event.start.slice(0, 10)}T00:00:00`;
  return event.start;
}

export function calendarHex(calendar: GoogleCalendarSource | undefined, index: number): string {
  if (calendar?.color && /^#[0-9a-f]{6}$/i.test(calendar.color)) return calendar.color;
  return ["#C7DEF2", "#CFE0B8", "#F7E3A1", "#F6C7C4", "#DCD3F0"][index % 5];
}

export function googleBoundary(isoDate: string, endOfRange = false): string {
  const date = parseDay(isoDate);
  if (endOfRange) date.setDate(date.getDate() + 1);
  return format(date, "yyyy-MM-dd'T'HH:mm:ssxxx");
}

export function googleTimeZone(accountTimeZone: string | undefined, calendar: GoogleCalendarSource | undefined): string {
  const candidate = accountTimeZone || calendar?.timeZone || "";
  if (/^[A-Za-z][A-Za-z0-9_+-]*(\/[A-Za-z][A-Za-z0-9_+-]*)+$/.test(candidate) || candidate === "UTC") return candidate;
  return "UTC";
}

export function buildPlannerPushItems(data: PlannerData, today = todayIso()): PlannerPushItem[] {
  const courses = new Map(data.courses.map((course) => [course.id, course]));
  const items: PlannerPushItem[] = [];

  for (const deliverable of data.deliverables) {
    if (deliverable.done || deliverable.due < today) continue;
    const course = courses.get(deliverable.courseId);
    const label = course?.code ? `${course.code} · ${deliverable.title}` : deliverable.title;
    items.push({
      kind: "deadline",
      id: deliverable.id,
      title: label.slice(0, 200),
      description: [
        "Deadline from Pudding Planner.",
        `${deliverable.weight}% of the course grade`,
        `${deliverable.estHours}h estimated`,
        deliverable.category ? `Type: ${deliverable.category}` : "",
      ]
        .filter(Boolean)
        .join("\n"),
      allDay: true,
      startDate: deliverable.due,
      endDate: addDays(deliverable.due, 1),
    });
  }

  for (const block of data.blocks) {
    if (block.kind === "class" || block.date < today) continue;
    const course = block.courseId ? courses.get(block.courseId) : undefined;
    const label = course?.code ? `${course.code} · ${block.title}` : block.title;
    const start = parseDay(block.date);
    start.setHours(0, block.startMin, 0, 0);
    const end = new Date(start.getTime() + block.durationMin * 60_000);
    items.push({
      kind: "block",
      id: block.id,
      title: label.slice(0, 200),
      description: [`Study block from Pudding Planner.`, `${block.durationMin} minutes.`, block.kind === "remediation" ? "Remediation block." : ""]
        .filter(Boolean)
        .join("\n"),
      allDay: false,
      startDateTime: format(start, "yyyy-MM-dd'T'HH:mm:ssxxx"),
      endDateTime: format(end, "yyyy-MM-dd'T'HH:mm:ssxxx"),
    });
  }

  return items
    .sort((a, b) => (a.startDate ?? a.startDateTime ?? "").localeCompare(b.startDate ?? b.startDateTime ?? ""))
    .slice(0, 60);
}
