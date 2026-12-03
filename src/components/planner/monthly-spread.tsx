"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, ListChecks, Plus, Sparkles, StickyNote, Target, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { usePlanner } from "@/lib/planner/store";
import {
  DAY_KEYS,
  DAY_LABELS,
  formatShort,
  minutesToLabel,
  monthDays,
  monthKeyOf,
  monthLabel,
  shiftMonth,
  todayIso,
  weekKeyOf,
  dayKeyOf,
  timeLabel,
} from "@/lib/planner/date";
import { findCrunch, scheduleDeliverables, STATUS_META } from "@/lib/planner/scheduler";
import { makeId } from "@/lib/planner/storage";
import { setAccomplishment } from "@/lib/planner/accomplishments";
import type { PaperStyle } from "@/lib/planner/types";
import { Spread } from "./planner-app";
import {
  ACCENTS,
  AccentPicker,
  HandTitle,
  PAPER_LABELS,
  Page,
  SectionTitle,
  SoftChip,
  ToneChip,
} from "./ui";
import { inputCls, tinyInputCls, softBtn, Field, FormDialog } from "./form";
import { ChecklistList } from "./checklist-list";
import { StickerLayer, StickerDock } from "./sticker-layer";
import { getDecor } from "@/lib/planner/decor";
import { useCalendar } from "@/lib/cloud/calendar-provider";
import { eventDate, eventTimeLabel } from "@/lib/cloud/calendar-utils";

export function MonthlySpread({ onOpenGoals }: { onOpenGoals: () => void }) {
  const { data, today, update } = usePlanner();
  const [month, setMonth] = useState(monthKeyOf(today || todayIso()));
  const [activeDay, setActiveDay] = useState<string | null>(null);
  const calendar = useCalendar();
  const calendarDays = useMemo(() => monthDays(month), [month]);

  useEffect(() => {
    if (calendar.status !== "ready") return;
    void calendar.refreshEvents(calendarDays[0], calendarDays[calendarDays.length - 1]);
  }, [calendar.status, calendar.refreshEvents, calendarDays]);

  const googleForDay = (day: string) =>
    calendar.events.filter((event) => !event.plannerRef && eventDate(event) === day);

  const derived = useMemo(() => {
    if (!data) return null;
    const open = data.deliverables.filter((item) => !item.done);
    const crunch = findCrunch(open);
    const schedule = scheduleDeliverables({
      deliverables: data.deliverables,
      today,
      availability: data.settings.availability,
      manualBlocks: data.blocks,
      crunchIds: crunch.crunched,
    });
    const byDay: Record<string, typeof data.deliverables> = {};
    const byCourse = new Map(data.courses.map((course) => [course.id, course]));
    for (const deliverable of data.deliverables) {
      byDay[deliverable.due] = [...(byDay[deliverable.due] ?? []), deliverable];
    }
    const minutesByDay: Record<string, number> = {};
    for (const block of schedule.blocks) {
      minutesByDay[block.date] = (minutesByDay[block.date] ?? 0) + block.durationMin;
    }
    const collisionCount: Record<string, number> = {};
    for (const item of open) {
      if (!crunch.crunched.has(item.id)) continue;
      collisionCount[item.id] = open.filter(
        (other) => Math.abs(new Date(other.due).getTime() - new Date(item.due).getTime()) <= 48 * 3600 * 1000,
      ).length;
    }
    const sortedOpen = [...open].sort((a, b) => a.due.localeCompare(b.due));
    const winsByDay: Record<string, number> = {};
    for (const win of data.accomplishments ?? []) {
      winsByDay[win.date] = (winsByDay[win.date] ?? 0) + 1;
    }
    return { open: sortedOpen, crunch, schedule, byDay, byCourse, minutesByDay, collisionCount, winsByDay };
  }, [data, today]);

  if (!data || !derived) return null;

  const monthKey = `monthly:${month}`;
  const paper = getDecor(data, monthKey).paper ?? data.settings.paper;
  const note = data.months[month] ?? { checklist: [], miniSchedule: [], memo: "" };
  const days = monthDays(month);
  const monthDeadlines = data.deliverables.filter((item) => monthKeyOf(item.due) === month);
  const crunchDays = days.filter((day) => (derived.byDay[day] ?? []).some((item) => derived.collisionCount[item.id]));
  const plannedMinutes = days.reduce((total, day) => total + (derived.minutesByDay[day] ?? 0), 0);
  const topGoals = data.goals.filter((goal) => !goal.done).slice(0, 3);

  const updateMonth = (recipe: (current: typeof note) => typeof note) => {
    update((draft) => ({
      ...draft,
      months: { ...draft.months, [month]: recipe(draft.months[month] ?? { checklist: [], miniSchedule: [], memo: "" }) },
    }));
  };

  const toggleMonthItem = (id: string, done: boolean) => {
    update((draft) => {
      const current = draft.months[month] ?? { checklist: [], miniSchedule: [], memo: "" };
      const item = current.checklist.find((entry) => entry.id === id);
      if (!item) return draft;
      return {
        ...draft,
        months: {
          ...draft.months,
          [month]: {
            ...current,
            checklist: current.checklist.map((entry) => (entry.id === id ? { ...entry, done } : entry)),
          },
        },
        accomplishments: setAccomplishment(draft.accomplishments, {
          sourceId: id,
          source: "month",
          date: todayIso(),
          text: item.text,
          done,
        }),
      };
    });
  };

  const renameMonthItem = (id: string, text: string) => {
    update((draft) => {
      const current = draft.months[month] ?? { checklist: [], miniSchedule: [], memo: "" };
      const item = current.checklist.find((entry) => entry.id === id);
      return {
        ...draft,
        months: {
          ...draft.months,
          [month]: {
            ...current,
            checklist: current.checklist.map((entry) => (entry.id === id ? { ...entry, text } : entry)),
          },
        },
        accomplishments: item?.done
          ? setAccomplishment(draft.accomplishments, { sourceId: id, source: "month", date: todayIso(), text, done: true })
          : draft.accomplishments,
      };
    });
  };

  const setPaper = (value: PaperStyle) => {
    update((draft) => ({
      ...draft,
      pages: {
        ...draft.pages,
        [monthKey]: { stickers: [], photos: [], ...(draft.pages[monthKey] ?? {}), paper: value },
      },
    }));
  };

  return (
    <>
      <Spread
        left={
          <Page paper={paper} decor="left" className="min-h-[760px] p-4 sm:p-6">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-trim-deep">Monthly spread</p>
                <h2 className="font-display text-[26px] leading-tight text-ink sm:text-[30px]">{monthLabel(month)}</h2>
                <HandTitle className="mt-0.5 text-ink-soft">{data.settings.displayName}&apos;s month</HandTitle>
              </div>
              <div className="flex items-center gap-1">
                <button type="button" aria-label="Previous month" className={softBtn + " !px-2"} onClick={() => setMonth(shiftMonth(month, -1))}>
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <button type="button" className="rounded-full border border-trim/45 bg-paper/80 px-2.5 py-1.5 text-[11px] font-semibold text-ink-soft" onClick={() => setMonth(monthKeyOf(today))}>
                  Today
                </button>
                <button type="button" aria-label="Next month" className={softBtn + " !px-2"} onClick={() => setMonth(shiftMonth(month, 1))}>
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-trim/30 bg-paper/70 px-2.5 py-2">
              <select
                aria-label="Paper style for this spread"
                value={paper}
                onChange={(event) => setPaper(event.target.value as PaperStyle)}
                className="rounded-lg border border-trim/35 bg-paper px-2 py-1 text-[11px] font-medium text-ink-soft"
              >
                {(Object.keys(PAPER_LABELS) as PaperStyle[]).map((option) => (
                  <option key={option} value={option}>{PAPER_LABELS[option]}</option>
                ))}
              </select>
              <span className="text-[10px] font-semibold uppercase tracking-wide text-ink-soft">Accent</span>
              <AccentPicker
                size="sm"
                value={data.settings.accent}
                onChange={(accent) => update((draft) => ({ ...draft, settings: { ...draft.settings, accent } }))}
              />
              <StickerDock pageKey={monthKey} className="ml-auto" />
            </div>

            <div className="mt-4 space-y-4">
              <section className="rounded-2xl border border-trim/35 bg-paper/80 p-3">
                <SectionTitle icon={ListChecks} action={<button type="button" className="text-[10px] font-bold text-trim-deep" onClick={() => updateMonth((current) => ({ ...current, checklist: [...current.checklist, { id: makeId("chk"), text: "", done: false }] }))}>+ Add</button>}>
                  Checklist
                </SectionTitle>
                <ChecklistList
                  className="mt-2"
                  items={note.checklist}
                  emptyLabel="Nothing on the list yet."
                  onToggle={toggleMonthItem}
                  onChangeText={renameMonthItem}
                  onRemove={(id) => updateMonth((current) => ({ ...current, checklist: current.checklist.filter((entry) => entry.id !== id) }))}
                  onReorder={(fromId, toId) =>
                    updateMonth((current) => {
                      const from = current.checklist.findIndex((entry) => entry.id === fromId);
                      const to = current.checklist.findIndex((entry) => entry.id === toId);
                      if (from < 0 || to < 0 || from === to) return current;
                      const checklist = [...current.checklist];
                      const [moved] = checklist.splice(from, 1);
                      checklist.splice(to, 0, moved);
                      return { ...current, checklist };
                    })
                  }
                />
              </section>

              <section className="rounded-2xl border border-trim/35 bg-paper/80 p-3">
                <SectionTitle icon={CalendarDays} action={<button type="button" className="text-[10px] font-bold text-trim-deep" onClick={() => updateMonth((current) => ({ ...current, miniSchedule: [...current.miniSchedule, { id: makeId("mini"), label: "", time: "" }] }))}>+ Add</button>}>
                  Mini schedule
                </SectionTitle>
                <ul className="mt-2 space-y-1.5">
                  {note.miniSchedule.length === 0 ? <li className="text-[11px] italic text-ink-soft/80">Fixed commitments, classes, rituals.</li> : null}
                  {note.miniSchedule.map((slot) => (
                    <li key={slot.id} className="flex items-center gap-1.5">
                      <input
                        value={slot.time}
                        placeholder="Mon 10:00"
                        aria-label="Mini schedule time"
                        onChange={(event) =>
                          updateMonth((current) => ({
                            ...current,
                            miniSchedule: current.miniSchedule.map((entry) => (entry.id === slot.id ? { ...entry, time: event.target.value } : entry)),
                          }))
                        }
                        className={cn(tinyInputCls, "w-[86px] shrink-0")}
                      />
                      <input
                        value={slot.label}
                        placeholder="Studio seminar"
                        aria-label="Mini schedule label"
                        onChange={(event) =>
                          updateMonth((current) => ({
                            ...current,
                            miniSchedule: current.miniSchedule.map((entry) => (entry.id === slot.id ? { ...entry, label: event.target.value } : entry)),
                          }))
                        }
                        className={tinyInputCls}
                      />
                      <button
                        type="button"
                        aria-label="Remove mini schedule entry"
                        className="text-ink-soft/70 hover:text-[#7c3330]"
                        onClick={() => updateMonth((current) => ({ ...current, miniSchedule: current.miniSchedule.filter((entry) => entry.id !== slot.id) }))}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="rounded-2xl border border-trim/35 bg-paper/80 p-3">
                <SectionTitle icon={Target} action={<button type="button" className="text-[10px] font-bold text-trim-deep" onClick={onOpenGoals}>Open board</button>}>
                  Goal tracker
                </SectionTitle>
                <ul className="mt-2 space-y-2">
                  {topGoals.length === 0 ? <li className="text-[11px] italic text-ink-soft/80">No active goals — add a few on the Goals spread.</li> : null}
                  {topGoals.map((goal) => (
                    <li key={goal.id}>
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-[11px] font-semibold text-ink">{goal.title}</span>
                        <span className="shrink-0 text-[10px] text-ink-soft">{goal.progress}/{goal.target}</span>
                      </div>
                      <div className="mt-1 flex gap-0.5">
                        {Array.from({ length: goal.target }, (_, index) => (
                          <span
                            key={index}
                            className={cn("h-1.5 flex-1 rounded-full", index < goal.progress ? ACCENTS[goal.accent].strip : "bg-trim/20")}
                          />
                        ))}
                      </div>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="rounded-2xl border border-trim/35 bg-paper/80 p-3">
                <SectionTitle icon={StickyNote}>Memo</SectionTitle>
                <textarea
                  value={note.memo}
                  onChange={(event) => updateMonth((current) => ({ ...current, memo: event.target.value }))}
                  rows={4}
                  placeholder="Notes for the month…"
                  className="mt-2 w-full resize-none rounded-xl border border-transparent bg-transparent p-1 font-hand text-lg leading-snug text-ink outline-none focus:border-trim/30 focus:bg-paper"
                />
              </section>
            </div>

            <div className="mt-auto pt-4 text-[10px] text-ink-soft">
              <p>
                {monthDeadlines.length} deadline{monthDeadlines.length === 1 ? "" : "s"} this month · {crunchDays.length} crunch day
                {crunchDays.length === 1 ? "" : "s"} · {minutesToLabel(plannedMinutes)} auto-planned
              </p>
            </div>
          </Page>
        }
        right={
          <Page paper={paper} decor="right" className="min-h-[760px] p-3 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="grid h-7 w-7 place-items-center rounded-full border border-trim/40 bg-butter/50">
                  <CalendarDays className="h-4 w-4 text-trim-deep" aria-hidden />
                </span>
                <h2 className="font-display text-lg text-ink">{monthLabel(month)}</h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-ink-soft">
                  <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-trim-deep" /> deadline</span>
                  <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-[#cf5a52]" /> crunch</span>
                  <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-[#7aa34a]" /> study block</span>
                  <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-sky" /> google</span>
                  <span className="inline-flex items-center gap-1"><Sparkles className="h-2.5 w-2.5 text-[#7a6aa8]" /> accomplished</span>
                </div>
                <StickerDock pageKey={monthKey} />
              </div>
            </div>

            <div className="mt-3 overflow-x-auto scroll-thin pb-1">
              <div className="min-w-[600px]">
                <div className="grid grid-cols-7 gap-1">
                  {DAY_KEYS.map((day) => (
                    <div key={day} className="pb-1 text-center text-[10px] font-bold uppercase tracking-[0.14em] text-trim-deep">
                      {DAY_LABELS[day]}
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-1">
                  {days.map((day) => {
                    const inMonth = monthKeyOf(day) === month;
                    const deadlines = derived.byDay[day] ?? [];
                    const notes = data.days[day]?.notes;
                    const collision = deadlines.some((item) => derived.collisionCount[item.id]);
                    const minutes = derived.minutesByDay[day] ?? 0;
                    const wins = derived.winsByDay[day] ?? 0;
                    return (
                      <button
                        type="button"
                        key={day}
                        onClick={() => setActiveDay(day)}
                        aria-label={`${formatShort(day)} — ${deadlines.length} deadlines, ${minutesToLabel(minutes)} planned${wins ? `, ${wins} accomplished` : ""}`}
                        className={cn(
                          "relative min-h-[104px] overflow-hidden rounded-lg border p-1.5 text-left align-top transition sm:min-h-[118px]",
                          inMonth ? "border-trim/25 bg-paper/75 hover:border-trim/60 hover:bg-butter/20" : "border-trim/15 bg-paper-deep/40 text-ink-soft/70",
                          collision && inMonth && "bg-strawberry/25",
                          day === today && "ring-2 ring-trim-deep/60",
                        )}
                      >
                        <div className="flex items-center justify-between">
                          <span
                            className={cn(
                              "inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-bold",
                              day === today ? "bg-trim-deep text-paper" : inMonth ? "text-ink" : "text-ink-soft/60",
                            )}
                          >
                            {Number(day.slice(8, 10))}
                          </span>
                          <div className="flex items-center gap-1">
                            {wins > 0 ? (
                              <span
                                className="inline-flex items-center gap-0.5 rounded-full bg-lavender/60 px-1 text-[9px] font-bold text-[#463563]"
                                title={`${wins} accomplished`}
                              >
                                <Sparkles className="h-2.5 w-2.5" aria-hidden /> {wins}
                              </span>
                            ) : null}
                            {collision ? <span className="text-[9px] font-bold uppercase tracking-wide text-[#7c3330]">crunch</span> : null}
                          </div>
                        </div>
                        <div className="mt-1 space-y-0.5">
                          {deadlines.slice(0, 2).map((item) => {
                            const course = derived.byCourse.get(item.courseId);
                            return (
                              <span key={item.id} className="flex items-center gap-1 truncate text-[9px] font-semibold leading-tight text-ink">
                                <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", ACCENTS[course?.accent ?? "matcha"].strip)} />
                                <span className="truncate">{item.title}</span>
                              </span>
                            );
                          })}
                          {deadlines.length > 2 ? <span className="text-[9px] text-ink-soft">+{deadlines.length - 2} more</span> : null}
                          {googleForDay(day).slice(0, 1).map((event) => {
                            const source = calendar.calendars.find((item) => item.id === event.calendarId);
                            return (
                              <span key={event.id} className="mt-0.5 flex items-center gap-1 truncate rounded bg-sky/35 px-1 text-[9px] font-medium leading-tight text-[#28536f]">
                                <span className="h-1.5 w-1.5 shrink-0 rounded-full border border-white/70" style={{ backgroundColor: source?.color || "#9dc4e4" }} />
                                <span className="truncate">{event.allDay ? "All day" : eventTimeLabel(event).split(" – ")[0]} · {event.title}</span>
                              </span>
                            );
                          })}
                          {googleForDay(day).length > 1 ? (
                            <span className="text-[9px] text-[#28536f]">+{googleForDay(day).length - 1} google</span>
                          ) : null}
                        </div>
                        {notes ? <p className="mt-1 line-clamp-2 font-hand text-[12px] leading-tight text-ink-soft">{notes}</p> : null}
                        {minutes > 0 ? <span className="mt-1 inline-block rounded-full bg-matcha/60 px-1.5 text-[9px] font-semibold text-[#3d5226]">{minutesToLabel(minutes)}</span> : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <div className="rounded-xl border border-trim/30 bg-paper/75 p-2">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink-soft">Crunch watch</p>
                {derived.crunch.crunched.size === 0 ? (
                  <p className="mt-1 text-[11px] text-ink-soft">No 48-hour collisions in your open deadlines. Cushions are comfortable.</p>
                ) : (
                  <p className="mt-1 text-[11px] text-ink-soft">
                    {derived.crunch.crunched.size} items share a 48-hour window. Prep blocks are front-loaded one to two weeks early.
                  </p>
                )}
              </div>
              <div className="rounded-xl border border-trim/30 bg-paper/75 p-2">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink-soft">Next up</p>
                {derived.open.slice(0, 2).map((item) => (
                  <div key={item.id} className="mt-1 flex items-center justify-between gap-2">
                    <span className="truncate text-[11px] font-semibold text-ink">{item.title}</span>
                    <ToneChip tone={STATUS_META[derived.schedule.statuses[item.id]?.status ?? "ontrack"].tone}>{STATUS_META[derived.schedule.statuses[item.id]?.status ?? "ontrack"].label}</ToneChip>
                  </div>
                ))}
                {derived.open.length === 0 ? <p className="mt-1 text-[11px] text-ink-soft">Nothing open. Add a course to get started.</p> : null}
              </div>
            </div>

            <StickerLayer pageKey={monthKey} />
          </Page>
        }
      />

      {activeDay ? (
        <DaySheet
          date={activeDay}
          open={Boolean(activeDay)}
          onOpenChange={(open) => !open && setActiveDay(null)}
          collisionCount={derived.collisionCount}
        />
      ) : null}
    </>
  );
}

function DaySheet({
  date,
  open,
  onOpenChange,
  collisionCount,
}: {
  date: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  collisionCount: Record<string, number>;
}) {
  const { data, update } = usePlanner();
  const calendar = useCalendar();
  const [pinCard, setPinCard] = useState("");
  if (!data) return null;
  const day = data.days[date] ?? { notes: "", checklist: [] };
  const deliverables = data.deliverables.filter((item) => item.due === date);
  const quizzes = data.quizzes.filter((quiz) => quiz.scheduledFor === date);
  const blocks = data.blocks.filter((block) => block.date === date);
  const pins = data.pins.filter((pin) => pin.day === date);

  const patchDay = (recipe: (current: typeof day) => typeof day) => {
    update((draft) => ({ ...draft, days: { ...draft.days, [date]: recipe(draft.days[date] ?? { notes: "", checklist: [] }) } }));
  };

  const toggleDayItem = (id: string, done: boolean) => {
    update((draft) => {
      const current = draft.days[date] ?? { notes: "", checklist: [] };
      const item = current.checklist.find((entry) => entry.id === id);
      if (!item) return draft;
      return {
        ...draft,
        days: {
          ...draft.days,
          [date]: {
            ...current,
            checklist: current.checklist.map((entry) => (entry.id === id ? { ...entry, done } : entry)),
          },
        },
        accomplishments: setAccomplishment(draft.accomplishments, {
          sourceId: id,
          source: "day",
          date,
          text: item.text,
          done,
        }),
      };
    });
  };

  const renameDayItem = (id: string, text: string) => {
    update((draft) => {
      const current = draft.days[date] ?? { notes: "", checklist: [] };
      const item = current.checklist.find((entry) => entry.id === id);
      return {
        ...draft,
        days: {
          ...draft.days,
          [date]: {
            ...current,
            checklist: current.checklist.map((entry) => (entry.id === id ? { ...entry, text } : entry)),
          },
        },
        accomplishments: item?.done
          ? setAccomplishment(draft.accomplishments, { sourceId: id, source: "day", date, text, done: true })
          : draft.accomplishments,
      };
    });
  };

  const wins = (data.accomplishments ?? []).filter((entry) => entry.date === date);

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={formatShort(date)}
      description="Notes, checklist, deadlines and anything pinned to this day."
      wide
      footer={<button type="button" className={softBtn} onClick={() => onOpenChange(false)}>Close day</button>}
    >
      <Field label="Notes">
        <textarea
          value={day.notes}
          rows={3}
          placeholder="What is happening today?"
          onChange={(event) => patchDay((current) => ({ ...current, notes: event.target.value }))}
          className={inputCls}
        />
      </Field>

      <div>
        <SectionTitle icon={ListChecks} action={<button type="button" className="text-[10px] font-bold text-trim-deep" onClick={() => patchDay((current) => ({ ...current, checklist: [...current.checklist, { id: makeId("day"), text: "", done: false }] }))}>+ Add</button>}>
          Day checklist
        </SectionTitle>
        <ChecklistList
          className="mt-1.5"
          items={day.checklist}
          emptyLabel="No day details yet."
          onToggle={toggleDayItem}
          onChangeText={renameDayItem}
          onRemove={(id) => patchDay((current) => ({ ...current, checklist: current.checklist.filter((entry) => entry.id !== id) }))}
          onReorder={(fromId, toId) =>
            patchDay((current) => {
              const from = current.checklist.findIndex((entry) => entry.id === fromId);
              const to = current.checklist.findIndex((entry) => entry.id === toId);
              if (from < 0 || to < 0 || from === to) return current;
              const checklist = [...current.checklist];
              const [moved] = checklist.splice(from, 1);
              checklist.splice(to, 0, moved);
              return { ...current, checklist };
            })
          }
        />
      </div>

      <div>
        <SectionTitle icon={Sparkles}>Accomplished</SectionTitle>
        {wins.length === 0 ? (
          <p className="mt-1.5 text-[11px] italic text-ink-soft">Tick a checklist item and it is recorded here for this day.</p>
        ) : (
          <ul className="mt-1.5 space-y-1">
            {wins.map((win) => (
              <li key={win.id} className="flex items-start gap-1.5 rounded-lg bg-butter/35 px-2 py-1 text-[11px] text-ink">
                <Sparkles className="mt-0.5 h-3 w-3 shrink-0 text-trim-deep" aria-hidden />
                <span className="min-w-0 flex-1">{win.text}</span>
                <span className="shrink-0 rounded-full bg-paper/80 px-1.5 text-[9px] font-semibold text-ink-soft">
                  {win.source === "month" ? "month list" : "day list"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {deliverables.length > 0 ? (
        <div className="rounded-xl border border-trim/30 bg-paper-deep/40 p-2.5">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink-soft">Due today</p>
          <ul className="mt-1 space-y-1">
            {deliverables.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate font-semibold text-ink">{item.title}</span>
                <span className="shrink-0 text-[10px] text-ink-soft">
                  {item.weight}% · {item.estHours}h {collisionCount[item.id] ? "· crunch" : ""}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {blocks.length > 0 || quizzes.length > 0 ? (
        <div className="rounded-xl border border-trim/30 bg-paper-deep/40 p-2.5">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink-soft">Scheduled</p>
          <ul className="mt-1 space-y-1 text-[11px] text-ink">
            {blocks.map((block) => (
              <li key={block.id}>{block.title} · {timeLabel(block.startMin)}</li>
            ))}
            {quizzes.map((quiz) => (
              <li key={quiz.id}>Evening recall · {quiz.title}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {calendar.events.filter((event) => !event.plannerRef && eventDate(event) === date).length > 0 ? (
        <div className="rounded-xl border border-sky/70 bg-sky/25 p-2.5">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#28536f]">From Google Calendar</p>
          <ul className="mt-1 space-y-1 text-[11px] text-ink">
            {calendar.events
              .filter((event) => !event.plannerRef && eventDate(event) === date)
              .map((event) => (
                <li key={event.id} className="flex items-start gap-1.5">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#5f93b5]" aria-hidden />
                  <span className="min-w-0 flex-1">
                    {event.htmlLink ? (
                      <a href={event.htmlLink} target="_blank" rel="noopener noreferrer" className="font-medium underline decoration-dotted">
                        {event.title}
                      </a>
                    ) : (
                      <span className="font-medium">{event.title}</span>
                    )}
                    <span className="text-ink-soft"> · {eventTimeLabel(event)}</span>
                    {event.location ? <span className="text-ink-soft"> · {event.location}</span> : null}
                  </span>
                </li>
              ))}
          </ul>
        </div>
      ) : null}

      <div className="rounded-xl border border-trim/30 bg-paper-deep/40 p-2.5">
        <SectionTitle>Pinned links</SectionTitle>
        {pins.length > 0 ? (
          <ul className="mt-1 space-y-1">
            {pins.map((pin) => {
              const card = data.cards.find((entry) => entry.id === pin.cardId);
              return (
                <li key={pin.id} className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="truncate">{card?.title ?? "Card"}</span>
                  <button type="button" aria-label="Unpin card from this day" onClick={() => update((draft) => ({ ...draft, pins: draft.pins.filter((entry) => entry.id !== pin.id) }))}>
                    <X className="h-3 w-3 text-ink-soft" />
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-1 text-[11px] text-ink-soft">Pin a card so its links sit right on this day.</p>
        )}
        <div className="mt-2 flex gap-1.5">
          <select aria-label="Card to pin" value={pinCard} onChange={(event) => setPinCard(event.target.value)} className={tinyInputCls}>
            <option value="">Choose a card…</option>
            {data.cards.map((card) => (
              <option key={card.id} value={card.id}>{card.title}</option>
            ))}
          </select>
          <button
            type="button"
            className={softBtn + " shrink-0"}
            disabled={!pinCard}
            onClick={() => {
              const card = data.cards.find((entry) => entry.id === pinCard);
              if (!card) return;
              update((draft) => ({
                ...draft,
                pins: [...draft.pins, { id: makeId("pin"), cardId: card.id, pageKey: `weekly:${weekKeyOf(date)}`, day: date }],
              }));
              setPinCard("");
            }}
          >
            <Plus className="h-3 w-3" /> Pin
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <SoftChip>{DAY_LABELS[dayKeyOf(date)]}</SoftChip>
        <SoftChip>week {weekKeyOf(date)}</SoftChip>
        {collisionCount[deliverables[0]?.id ?? ""] ? <ToneChip tone="red">48-hour crunch</ToneChip> : null}
      </div>
    </FormDialog>
  );
}
