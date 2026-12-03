"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarClock, ChevronLeft, ChevronRight, Link2, NotebookPen, Pin, Plus, Sparkles, Trash2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { usePlanner } from "@/lib/planner/store";
import {
  DAY_LABELS,
  addDays,
  dayKeyOf,
  formatShort,
  formatWeekRange,
  minutesToLabel,
  timeLabel,
  todayIso,
  weekDays,
  weekKeyOf,
  weekStart,
} from "@/lib/planner/date";
import { findCrunch, scheduleDeliverables, STATUS_META } from "@/lib/planner/scheduler";
import { makeId } from "@/lib/planner/storage";
import { getDecor } from "@/lib/planner/decor";
import { displayHost, normaliseUrl } from "@/lib/planner/links";
import type { BlockKind, ManualBlock, PaperStyle } from "@/lib/planner/types";
import { Spread } from "./planner-app";
import {
  ACCENTS,
  EmptyNote,
  HandTitle,
  PAPER_LABELS,
  Page,
  PrettyCheckbox,
  SectionTitle,
  SoftChip,
  StickerArt,
  ToneChip,
} from "./ui";
import { Field, FormDialog, inputCls, primaryBtn, softBtn } from "./form";
import { StickerDock, StickerLayer } from "./sticker-layer";
import { QuizDialog } from "./quiz-dialog";
import { useCalendar } from "@/lib/cloud/calendar-provider";
import { eventDate, eventSortValue, eventTimeLabel } from "@/lib/cloud/calendar-utils";

const KINDS: { value: BlockKind; label: string }[] = [
  { value: "study", label: "Study" },
  { value: "remediation", label: "Remediation" },
  { value: "class", label: "Class" },
  { value: "quiz", label: "Quiz" },
];

export function WeeklySpread() {
  const { data, today, update } = usePlanner();
  const [week, setWeek] = useState(weekStart(today || todayIso()));
  const [blockDate, setBlockDate] = useState<string | null>(null);
  const [quizId, setQuizId] = useState<string | null>(null);
  const calendar = useCalendar();

  const days = useMemo(() => weekDays(week), [week]);

  useEffect(() => {
    if (calendar.status !== "ready") return;
    void calendar.refreshEvents(days[0], days[days.length - 1]);
  }, [calendar.status, calendar.refreshEvents, days]);

  const pageKey = `weekly:${weekKeyOf(week)}`;
  const paper = data ? getDecor(data, pageKey).paper ?? data.settings.paper : "grid";

  const derived = useMemo(() => {
    if (!data) return null;
    const crunch = findCrunch(data.deliverables.filter((item) => !item.done));
    const schedule = scheduleDeliverables({
      deliverables: data.deliverables,
      today,
      availability: data.settings.availability,
      manualBlocks: data.blocks,
      crunchIds: crunch.crunched,
    });
    const autoForWeek = schedule.blocks.filter((block) => days.includes(block.date));
    const minutes = [...autoForWeek, ...data.blocks.filter((block) => days.includes(block.date))].reduce(
      (total, block) => total + block.durationMin,
      0,
    );
    return { crunch, schedule, autoForWeek, minutes };
  }, [data, today, days]);

  if (!data || !derived) return null;

  const weekNote = data.weeks[weekKeyOf(week)]?.notes ?? "";
  const quizzes = data.quizzes.filter((quiz) => days.includes(quiz.scheduledFor));
  const pins = data.pins.filter((pin) => pin.pageKey === pageKey || (pin.day && days.includes(pin.day)));
  const openDeliverables = data.deliverables.filter((item) => !item.done && days.includes(item.due));
  const wins = (data.accomplishments ?? []).filter((win) => days.includes(win.date));

  const setPaper = (value: PaperStyle) => {
    update((draft) => ({
      ...draft,
      pages: {
        ...draft.pages,
        [pageKey]: { stickers: [], photos: [], ...(draft.pages[pageKey] ?? {}), paper: value },
      },
    }));
  };

  const toggleBlock = (id: string) => {
    update((draft) => ({ ...draft, completedBlocks: { ...draft.completedBlocks, [id]: !draft.completedBlocks[id] } }));
  };

  const removeBlock = (id: string) => {
    update((draft) => ({ ...draft, blocks: draft.blocks.filter((block) => block.id !== id) }));
  };

  return (
    <>
      <Spread
        left={
          <Page paper={paper} decor="left" className="min-h-[780px] p-4 sm:p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-trim-deep">Weekly spread</p>
                <h2 className="font-display text-[24px] leading-tight text-ink">{formatWeekRange(week)}</h2>
                <HandTitle className="text-ink-soft">week {weekKeyOf(week).split("-W")[1]} · {minutesToLabel(derived.minutes)} planned{wins.length > 0 ? ` · ${wins.length} win${wins.length === 1 ? "" : "s"}` : ""}</HandTitle>
              </div>
              <div className="flex items-center gap-1">
                <button type="button" aria-label="Previous week" className={softBtn + " !px-2"} onClick={() => setWeek(addDays(week, -7))}>
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <button type="button" className="rounded-full border border-trim/45 bg-paper/80 px-2.5 py-1.5 text-[11px] font-semibold text-ink-soft" onClick={() => setWeek(weekStart(today))}>
                  This week
                </button>
                <button type="button" aria-label="Next week" className={softBtn + " !px-2"} onClick={() => setWeek(addDays(week, 7))}>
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
              {openDeliverables.length > 0 ? (
                <span className="ml-auto text-[10px] font-semibold text-ink-soft">
                  {openDeliverables.length} due this week
                  {calendar.events.filter((event) => !event.plannerRef).length > 0
                    ? ` · ${calendar.events.filter((event) => !event.plannerRef).length} google events`
                    : ""}
                </span>
              ) : null}
            </div>

            <div className="mt-3 space-y-2">
              {days.map((day) => {
                const auto = derived.autoForWeek.filter((block) => block.date === day);
                const manual = data.blocks.filter((block) => block.date === day).sort((a, b) => a.startMin - b.startMin);
                const due = data.deliverables.filter((item) => item.due === day);
                const dayQuizzes = quizzes.filter((quiz) => quiz.scheduledFor === day);
                const dayPins = pins.filter((pin) => pin.day === day);
                const isToday = day === today;
                const dayGoogle = calendar.events
                  .filter((event) => !event.plannerRef && eventDate(event) === day)
                  .sort((a, b) => eventSortValue(a).localeCompare(eventSortValue(b)));
                return (
                  <div key={day} className={cn("rounded-xl border p-2", isToday ? "border-trim-deep/60 bg-butter/25" : "border-trim/25 bg-paper/60")}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-baseline gap-1.5">
                        <span className="font-display text-[12px] font-semibold uppercase tracking-wide text-ink">{DAY_LABELS[dayKeyOf(day)]}</span>
                        <span className={cn("text-[11px]", isToday ? "font-bold text-trim-deep" : "text-ink-soft")}>{formatShort(day)}</span>
                        {isToday ? <span className="rounded-full bg-trim-deep px-1.5 py-0.5 text-[9px] font-bold text-paper">today</span> : null}
                      </div>
                      <button type="button" className="inline-flex items-center gap-0.5 text-[10px] font-bold text-trim-deep hover:underline" onClick={() => setBlockDate(day)}>
                        <Plus className="h-3 w-3" /> Block
                      </button>
                    </div>

                    {dayGoogle.length > 0 ? (
                      <div className="mt-1 space-y-0.5 border-l-2 border-sky pl-1.5">
                        {dayGoogle.map((event) => (
                          <div key={event.id} className="flex items-center gap-1 text-[10px] text-[#28536f]">
                            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#5f93b5]" aria-hidden />
                            <span className="shrink-0 font-semibold">{eventTimeLabel(event)}</span>
                            {event.htmlLink ? (
                              <a href={event.htmlLink} target="_blank" rel="noopener noreferrer" className="truncate underline decoration-dotted">
                                {event.title}
                              </a>
                            ) : (
                              <span className="truncate">{event.title}</span>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : null}

                    {due.length > 0 ? (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {due.map((item) => {
                          const course = data.courses.find((entry) => entry.id === item.courseId);
                          const status = derived.schedule.statuses[item.id];
                          return (
                            <span key={item.id} className="inline-flex items-center gap-1 rounded-full border border-trim/35 bg-paper px-1.5 py-0.5 text-[9px] font-semibold text-ink">
                              <span className={cn("h-1.5 w-1.5 rounded-full", ACCENTS[course?.accent ?? "matcha"].strip)} />
                              {item.title}
                              {status ? <span className="font-medium text-ink-soft">· {status.label}</span> : null}
                            </span>
                          );
                        })}
                      </div>
                    ) : null}

                    <ul className="mt-1 space-y-1">
                      {[...auto.map((block) => ({ ...block, auto: true as const })), ...manual.map((block) => ({ ...block, auto: false as const }))]
                        .sort((a, b) => a.startMin - b.startMin)
                        .map((block) => {
                          const course = data.courses.find((entry) => entry.id === block.courseId);
                          const done = Boolean(data.completedBlocks[block.id]);
                          return (
                            <li key={block.id} className="group flex items-start gap-1.5 rounded-lg bg-paper/80 px-1.5 py-1">
                              <PrettyCheckbox checked={done} label={`Mark ${block.title} complete`} onChange={() => toggleBlock(block.id)} />
                              <div className="min-w-0 flex-1">
                                <p className={cn("truncate text-[11px] font-semibold text-ink", done && "text-ink-soft line-through")}>{block.title}</p>
                                <p className="flex flex-wrap items-center gap-1 text-[9px] text-ink-soft">
                                  <span>{timeLabel(block.startMin)}</span>
                                  <span>· {minutesToLabel(block.durationMin)}</span>
                                  {course ? (
                                    <span className="inline-flex items-center gap-0.5">
                                      · <span className={cn("h-1.5 w-1.5 rounded-full", ACCENTS[course.accent].strip)} /> {course.code ?? course.name}
                                    </span>
                                  ) : null}
                                  {"auto" in block && block.auto ? <span className="rounded bg-matcha/50 px-1 text-[8px] font-bold uppercase text-[#3d5226]">auto</span> : null}
                                  {"kind" in block && block.kind === "remediation" ? <span className="rounded bg-strawberry/60 px-1 text-[8px] font-bold uppercase text-[#7c3330]">remediate</span> : null}
                                </p>
                              </div>
                              {!block.auto ? (
                                <button type="button" aria-label="Delete study block" onClick={() => removeBlock(block.id)} className="opacity-100 transition md:opacity-0 md:group-hover:opacity-100">
                                  <Trash2 className="h-3 w-3 text-ink-soft hover:text-[#7c3330]" />
                                </button>
                              ) : null}
                            </li>
                          );
                        })}
                      {auto.length + manual.length === 0 ? (
                        <li className="rounded-lg border border-dashed border-trim/30 px-2 py-1.5 text-[10px] text-ink-soft">
                          Open evening — add a block or let the scheduler fill it.
                        </li>
                      ) : null}
                    </ul>

                    {dayQuizzes.map((quiz) => (
                      <button
                        key={quiz.id}
                        type="button"
                        onClick={() => setQuizId(quiz.id)}
                        className="mt-1 flex w-full items-center gap-1.5 rounded-lg border border-[#b9a9df] bg-lavender/45 px-1.5 py-1 text-left text-[10px] font-semibold text-[#463563] transition hover:bg-lavender/70"
                      >
                        <Sparkles className="h-3 w-3" aria-hidden />
                        Evening recall · {quiz.title.replace("Recall check · ", "")}
                      </button>
                    ))}
                    {dayPins.map((pin) => {
                      const card = data.cards.find((entry) => entry.id === pin.cardId);
                      if (!card) return null;
                      return (
                        <p key={pin.id} className="mt-1 flex items-center gap-1 text-[10px] text-ink-soft">
                          <Pin className="h-3 w-3" aria-hidden /> {card.title}
                        </p>
                      );
                    })}
                  </div>
                );
              })}
            </div>

            <p className="mt-3 text-[10px] text-ink-soft">
              Auto blocks come from the scheduler and reflow when availability or estimates change. Manual blocks stay exactly where
              you put them.
            </p>
          </Page>
        }
        right={
          <Page paper={paper} decor="right" className="min-h-[780px] p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-trim-deep">Scrapbook page</p>
                <h2 className="font-display text-[22px] leading-tight text-ink">{formatWeekRange(week)}</h2>
              </div>
              <StickerDock pageKey={pageKey} />
            </div>

            <div className="mt-3">
              <SectionTitle icon={NotebookPen}>Week log</SectionTitle>
              <textarea
                value={weekNote}
                rows={4}
                placeholder="How did the week go? What needs to move?"
                onChange={(event) =>
                  update((draft) => ({
                    ...draft,
                    weeks: { ...draft.weeks, [weekKeyOf(week)]: { notes: event.target.value } },
                  }))
                }
                className="mt-1.5 w-full resize-none rounded-xl border border-trim/30 bg-paper/75 p-2.5 font-hand text-lg leading-snug text-ink outline-none focus:border-trim-deep focus:bg-paper"
              />
            </div>

            <div className="mt-3">
              <SectionTitle icon={Sparkles}>Wins this week</SectionTitle>
              {wins.length === 0 ? (
                <EmptyNote className="mt-1.5">
                  Check something off a checklist and it is saved here for the day you finished it.
                </EmptyNote>
              ) : (
                <ul className="mt-1.5 space-y-1.5">
                  {days.map((day) => {
                    const dayWins = wins.filter((win) => win.date === day);
                    if (dayWins.length === 0) return null;
                    return (
                      <li key={day} className="rounded-xl border border-trim/25 bg-paper/70 p-2">
                        <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-trim-deep">
                          {DAY_LABELS[dayKeyOf(day)]} · {formatShort(day)}
                        </p>
                        <ul className="mt-1 space-y-0.5">
                          {dayWins.map((win) => (
                            <li key={win.id} className="flex items-start gap-1 text-[11px] text-ink">
                              <Sparkles className="mt-0.5 h-3 w-3 shrink-0 text-trim-deep" aria-hidden />
                              <span className="min-w-0 flex-1">{win.text}</span>
                              {win.source === "month" ? (
                                <span className="shrink-0 text-[9px] text-ink-soft">month list</span>
                              ) : null}
                            </li>
                          ))}
                        </ul>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="mt-3">
              <SectionTitle icon={CalendarClock}>Evening recall</SectionTitle>
              {quizzes.length === 0 ? (
                <EmptyNote className="mt-1.5">No quiz scheduled this week. Open a course in the Syllabus spread and generate one from a topic.</EmptyNote>
              ) : (
                <ul className="mt-1.5 space-y-1.5">
                  {quizzes.map((quiz) => {
                    const topic = data.topics.find((item) => item.id === quiz.topicId);
                    const course = data.courses.find((item) => item.id === quiz.courseId);
                    const result = data.quizResults.filter((item) => item.quizId === quiz.id).sort((a, b) => b.takenAt.localeCompare(a.takenAt))[0];
                    return (
                      <li key={quiz.id} className="flex items-center gap-2 rounded-xl border border-trim/30 bg-paper/75 p-2">
                        <StickerArt kind="star" className="h-7 w-7 shrink-0" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[11px] font-semibold text-ink">{topic?.title ?? quiz.title}</p>
                          <p className="text-[10px] text-ink-soft">
                            {formatShort(quiz.scheduledFor)} · {course?.code ?? course?.name ?? "Course"}
                            {result ? ` · last ${result.correct}/${result.total}` : " · not taken"}
                          </p>
                        </div>
                        <button type="button" className={softBtn + " shrink-0 !px-2"} onClick={() => setQuizId(quiz.id)}>
                          {result ? "Retake" : "Start"}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="mt-3">
              <SectionTitle
                icon={Link2}
                action={<PinCardButton pageKey={pageKey} />}
              >
                Pinned cards
              </SectionTitle>
              {pins.length === 0 ? (
                <EmptyNote className="mt-1.5">Pin the course card you keep opening. Its links stay on this page for the whole week.</EmptyNote>
              ) : (
                <ul className="mt-1.5 space-y-2">
                  {pins.map((pin) => {
                    const card = data.cards.find((entry) => entry.id === pin.cardId);
                    if (!card) return null;
                    return (
                      <li key={pin.id} className="rounded-xl border border-trim/35 bg-paper/85 p-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-[11px] font-bold text-ink">{card.title}</p>
                            <p className="text-[9px] text-ink-soft">
                              {pin.day ? `Pinned to ${formatShort(pin.day)}` : "Pinned to this week"}
                              {pin.linkId ? " · single link" : ""}
                            </p>
                          </div>
                          <button
                            type="button"
                            aria-label="Unpin card"
                            onClick={() => update((draft) => ({ ...draft, pins: draft.pins.filter((entry) => entry.id !== pin.id) }))}
                          >
                            <X className="h-3 w-3 text-ink-soft hover:text-[#7c3330]" />
                          </button>
                        </div>
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {(pin.linkId ? card.links.filter((link) => link.id === pin.linkId) : card.links).map((link) => {
                            const href = normaliseUrl(link.url);
                            if (!href) return null;
                            return (
                              <a
                                key={link.id}
                                href={href}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded-full border border-trim/40 bg-butter/35 px-2 py-0.5 text-[10px] font-semibold text-ink transition hover:bg-butter/70"
                                title={displayHost(link.url)}
                              >
                                {link.label}
                              </a>
                            );
                          })}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="mt-3 rounded-xl border border-trim/30 bg-paper/70 p-2.5">
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink-soft">This week at a glance</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                <SoftChip>{minutesToLabel(derived.minutes)} planned</SoftChip>
                <SoftChip>{derived.autoForWeek.length} auto blocks</SoftChip>
                <SoftChip>{openDeliverables.length} due</SoftChip>
                {derived.crunch.crunched.size > 0 ? <ToneChip tone="red">crunch watch</ToneChip> : null}
                {derived.crunch.crunched.size === 0 ? <ToneChip tone="green">no collisions</ToneChip> : null}
              </div>
              {openDeliverables[0] ? (
                <p className="mt-2 text-[10px] text-ink-soft">
                  Next: <span className="font-semibold text-ink">{openDeliverables[0].title}</span> ·{" "}
                  {STATUS_META[derived.schedule.statuses[openDeliverables[0].id]?.status ?? "ontrack"].label}
                </p>
              ) : null}
            </div>

            <StickerLayer pageKey={pageKey} />
          </Page>
        }
      />

      {blockDate ? <BlockDialog date={blockDate} open={Boolean(blockDate)} onOpenChange={(open) => !open && setBlockDate(null)} /> : null}
      <QuizDialog quizId={quizId} open={Boolean(quizId)} onOpenChange={(open) => !open && setQuizId(null)} />
    </>
  );
}

function PinCardButton({ pageKey }: { pageKey: string }) {
  const { data, update } = usePlanner();
  const [open, setOpen] = useState(false);
  const [cardId, setCardId] = useState("");
  if (!data) return null;
  return (
    <>
      <button type="button" className="text-[10px] font-bold text-trim-deep" onClick={() => setOpen(true)}>+ Pin</button>
      <FormDialog
        open={open}
        onOpenChange={setOpen}
        title="Pin a card to this week"
        description="The card's links will sit on the scrapbook page and in the planner."
        footer={
          <>
            <button type="button" className={softBtn} onClick={() => setOpen(false)}>Cancel</button>
            <button
              type="button"
              className={primaryBtn}
              disabled={!cardId}
              onClick={() => {
                const card = data.cards.find((entry) => entry.id === cardId);
                if (!card) return;
                update((draft) => ({ ...draft, pins: [...draft.pins, { id: makeId("pin"), cardId: card.id, pageKey }] }));
                setCardId("");
                setOpen(false);
              }}
            >
              Pin card
            </button>
          </>
        }
      >
        <Field label="Card">
          <select className={inputCls} value={cardId} onChange={(event) => setCardId(event.target.value)}>
            <option value="">Choose a card…</option>
            {data.cards.map((card) => (
              <option key={card.id} value={card.id}>{card.title}</option>
            ))}
          </select>
        </Field>
      </FormDialog>
    </>
  );
}

function BlockDialog({ date, open, onOpenChange }: { date: string; open: boolean; onOpenChange: (open: boolean) => void }) {
  const { data, update } = usePlanner();
  const [title, setTitle] = useState("");
  const [courseId, setCourseId] = useState("");
  const [start, setStart] = useState("18:00");
  const [duration, setDuration] = useState(60);
  const [kind, setKind] = useState<BlockKind>("study");
  if (!data) return null;

  const add = () => {
    const [hours, minutes] = start.split(":").map(Number);
    const block: ManualBlock = {
      id: makeId("block"),
      title: title.trim() || "Study block",
      courseId: courseId || undefined,
      date,
      startMin: Math.max(0, Math.min(23 * 60 + 30, (hours || 18) * 60 + (minutes || 0))),
      durationMin: duration,
      kind,
    };
    update((draft) => ({ ...draft, blocks: [...draft.blocks, block] }));
    setTitle("");
    onOpenChange(false);
  };

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Add a study block"
      description={`${formatShort(date)} — manual blocks are never moved by the scheduler.`}
      footer={
        <>
          <button type="button" className={softBtn} onClick={() => onOpenChange(false)}>Cancel</button>
          <button type="button" className={primaryBtn} onClick={add}>Add block</button>
        </>
      }
    >
      <Field label="What are you working on?">
        <input className={inputCls} value={title} placeholder="e.g. Motion prototype pass" onChange={(event) => setTitle(event.target.value)} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Course">
          <select className={inputCls} value={courseId} onChange={(event) => setCourseId(event.target.value)}>
            <option value="">No course</option>
            {data.courses.map((course) => (
              <option key={course.id} value={course.id}>{course.name}</option>
            ))}
          </select>
        </Field>
        <Field label="Type">
          <select className={inputCls} value={kind} onChange={(event) => setKind(event.target.value as BlockKind)}>
            {KINDS.map((item) => (
              <option key={item.value} value={item.value}>{item.label}</option>
            ))}
          </select>
        </Field>
        <Field label="Start time">
          <input type="time" className={inputCls} value={start} onChange={(event) => setStart(event.target.value)} />
        </Field>
        <Field label="Duration">
          <select className={inputCls} value={duration} onChange={(event) => setDuration(Number(event.target.value))}>
            {[30, 45, 60, 90, 120, 180].map((value) => (
              <option key={value} value={value}>{minutesToLabel(value)}</option>
            ))}
          </select>
        </Field>
      </div>
      <p className="text-[10px] text-ink-soft">Tip: the scheduler adds its own blocks around anything you place here.</p>
    </FormDialog>
  );
}
