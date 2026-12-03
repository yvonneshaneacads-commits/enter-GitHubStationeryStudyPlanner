import {
  addDays as dfAddDays,
  differenceInCalendarDays,
  endOfMonth,
  format,
  getISOWeek,
  parseISO as dfParseISO,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import type { DayKey } from "./types.ts";

export const DAY_KEYS: DayKey[] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
export const DAY_LABELS: Record<DayKey, string> = {
  mon: "Mon",
  tue: "Tue",
  wed: "Wed",
  thu: "Thu",
  fri: "Fri",
  sat: "Sat",
  sun: "Sun",
};
export const DAY_NAMES: Record<DayKey, string> = {
  mon: "Monday",
  tue: "Tuesday",
  wed: "Wednesday",
  thu: "Thursday",
  fri: "Friday",
  sat: "Saturday",
  sun: "Sunday",
};

export function toIso(date: Date): string {
  return format(date, "yyyy-MM-dd");
}

export function todayIso(now = new Date()): string {
  return toIso(now);
}

export function parseDay(iso: string): Date {
  return dfParseISO(iso);
}

export function addDays(iso: string, days: number): string {
  return toIso(dfAddDays(parseDay(iso), days));
}

export function diffDays(from: string, to: string): number {
  return differenceInCalendarDays(parseDay(to), parseDay(from));
}

/** Monday-first day key for a date. */
export function dayKeyOf(iso: string): DayKey {
  const index = (parseDay(iso).getDay() + 6) % 7;
  return DAY_KEYS[index];
}

export function weekStart(iso: string): string {
  return toIso(startOfWeek(parseDay(iso), { weekStartsOn: 1 }));
}

export function weekDays(iso: string): string[] {
  const start = weekStart(iso);
  return Array.from({ length: 7 }, (_, index) => addDays(start, index));
}

export function weekKeyOf(iso: string): string {
  const date = parseDay(iso);
  return `${date.getFullYear()}-W${String(getISOWeek(date)).padStart(2, "0")}`;
}

export function monthKeyOf(iso: string): string {
  return iso.slice(0, 7);
}

export function monthLabel(monthKey: string): string {
  return format(parseDay(`${monthKey}-01`), "MMMM yyyy");
}

export function shiftMonth(monthKey: string, delta: number): string {
  const date = startOfMonth(parseDay(`${monthKey}-01`));
  const shifted = new Date(date.getFullYear(), date.getMonth() + delta, 1);
  return toIso(shifted).slice(0, 7);
}

export function monthDays(monthKey: string): string[] {
  const first = startOfMonth(parseDay(`${monthKey}-01`));
  const last = endOfMonth(first);
  const start = startOfWeek(first, { weekStartsOn: 1 });
  const total = Math.ceil((differenceInCalendarDays(last, start) + 1) / 7) * 7;
  return Array.from({ length: total }, (_, index) => toIso(dfAddDays(start, index)));
}

export function formatShort(iso: string): string {
  return format(parseDay(iso), "MMM d");
}

export function formatLong(iso: string): string {
  return format(parseDay(iso), "EEE, MMM d");
}

export function formatWeekRange(startIso: string): string {
  const end = addDays(startIso, 6);
  const startDate = parseDay(startIso);
  const endDate = parseDay(end);
  if (startDate.getMonth() === endDate.getMonth()) {
    return `${format(startDate, "MMM d")} – ${format(endDate, "d, yyyy")}`;
  }
  return `${format(startDate, "MMM d")} – ${format(endDate, "MMM d, yyyy")}`;
}

export function minutesToLabel(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
}

export function timeLabel(startMin: number): string {
  const hours24 = Math.floor(startMin / 60) % 24;
  const minutes = startMin % 60;
  const suffix = hours24 >= 12 ? "PM" : "AM";
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${hours12}:${String(minutes).padStart(2, "0")} ${suffix}`;
}

export function isToday(iso: string): boolean {
  return iso === todayIso();
}

export const MONTH_SHORT = Array.from({ length: 12 }, (_, index) =>
  format(new Date(2026, index, 1), "MMM"),
);
