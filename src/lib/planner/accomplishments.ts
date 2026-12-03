import { makeId } from "./storage.ts";
import type { Accomplishment } from "./types.ts";

export interface AccomplishmentInput {
  sourceId: string;
  source: "month" | "day";
  /** ISO day the item belongs to (the day sheet's date, or today for the month list). */
  date: string;
  text: string;
  done: boolean;
}

/**
 * Keeps the dated progress log in sync with a checklist item: ticking the item
 * records one entry for that day, un-ticking removes it, and re-ticking later
 * records it again for the new day.
 */
export function setAccomplishment(
  list: Accomplishment[] | undefined,
  input: AccomplishmentInput,
): Accomplishment[] {
  const remaining = (list ?? []).filter((entry) => entry.sourceId !== input.sourceId);
  const text = input.text.trim();
  if (!input.done || !text) return remaining;
  return [
    ...remaining,
    {
      id: makeId("win"),
      date: input.date,
      text,
      source: input.source,
      sourceId: input.sourceId,
      createdAt: new Date().toISOString(),
    },
  ];
}
