"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarDays,
  ListChecks,
  Network,
  Pencil,
  Plus,
  Sparkles,
  Target,
  Trash2,
  Wand2,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { usePlanner } from "@/lib/planner/store";
import { addDays, formatShort, minutesToLabel, todayIso, weekKeyOf, weekStart } from "@/lib/planner/date";
import { findCrunch, scheduleDeliverables, STATUS_META } from "@/lib/planner/scheduler";
import { gradeSummary, pointNeed, whatIf } from "@/lib/planner/grades";
import { buildTopicGraph, blockingPrereqs, masteryPercent, remediationTopic, topicState, type TopicState } from "@/lib/planner/mastery";
import { buildQuiz } from "@/lib/planner/quiz";
import { makeId } from "@/lib/planner/storage";
import type { Course, CourseKind, Deliverable, Pastel, Topic } from "@/lib/planner/types";
import { Spread } from "./planner-app";
import {
  ACCENTS,
  AccentPicker,
  EmptyNote,
  Page,
  PrettyCheckbox,
  ProgressBar,
  SectionTitle,
  SoftChip,
  StickerArt,
  ToneChip,
} from "./ui";
import { Field, FormDialog, InlineError, inputCls, primaryBtn, softBtn, tinyInputCls, dangerBtn } from "./form";
import { QuizDialog } from "./quiz-dialog";
import { SyllabusImportDialog } from "./syllabus-import";

const STATE_META: Record<TopicState, { label: string; tone: string; node: string }> = {
  blocked: { label: "Blocked", tone: "red", node: "border-[#e0a5a0] bg-strawberry/35" },
  "at-risk": { label: "At risk", tone: "yellow", node: "border-[#e4c878] bg-butter/35" },
  open: { label: "Ready", tone: "green", node: "border-trim/40 bg-paper" },
  mastered: { label: "Mastered", tone: "green", node: "border-[#a8c184] bg-matcha/35" },
};

export function SyllabusSpread() {
  const { data, today, update } = usePlanner();
  const [courseId, setCourseId] = useState("");
  const [topicId, setTopicId] = useState("");
  const [importOpen, setImportOpen] = useState(false);
  const [courseDialog, setCourseDialog] = useState<{ open: boolean; course?: Course }>({ open: false });
  const [topicDialog, setTopicDialog] = useState<{ open: boolean; topic?: Topic }>({ open: false });
  const [deliverableDialog, setDeliverableDialog] = useState<{ open: boolean; item?: Deliverable }>({ open: false });
  const [quizId, setQuizId] = useState<string | null>(null);
  const [target, setTarget] = useState(88);
  const [objectiveDraft, setObjectiveDraft] = useState("");
  const [prereqDraft, setPrereqDraft] = useState("");

  const course = data?.courses.find((item) => item.id === courseId) ?? data?.courses[0];
  const topics = useMemo(() => (data && course ? data.topics.filter((topic) => topic.courseId === course.id) : []), [data, course]);
  const topic = topics.find((item) => item.id === topicId) ?? topics[0];
  const courseDeliverables = useMemo(
    () => (data && course ? data.deliverables.filter((item) => item.courseId === course.id).sort((a, b) => a.due.localeCompare(b.due)) : []),
    [data, course],
  );

  const derived = useMemo(() => {
    if (!data) return null;
    const byId = new Map(topics.map((item) => [item.id, item]));
    const graph = buildTopicGraph(topics);
    const states = new Map(topics.map((item) => [item.id, topicState(item, byId)]));
    const allOpen = data.deliverables.filter((item) => !item.done);
    const crunch = findCrunch(allOpen);
    const schedule = scheduleDeliverables({
      deliverables: data.deliverables,
      today,
      availability: data.settings.availability,
      manualBlocks: data.blocks,
      crunchIds: crunch.crunched,
    });
    const summary = gradeSummary(courseDeliverables);
    const projection = whatIf(courseDeliverables, target);
    const mastery = topics.length
      ? Math.round(topics.reduce((total, item) => total + masteryPercent(item), 0) / topics.length)
      : 0;
    const weeks = Array.from({ length: 10 }, (_, index) => addDays(weekStart(today), index * 7));
    return { byId, graph, states, crunch, schedule, summary, projection, mastery, weeks };
  }, [data, topics, courseDeliverables, today, target]);

  if (!data || !derived) return null;

  const patchTopic = (id: string, values: Partial<Topic>) => {
    update((draft) => ({ ...draft, topics: draft.topics.map((item) => (item.id === id ? { ...item, ...values } : item)) }));
  };

  const createQuiz = () => {
    if (!topic || !course) return;
    const quiz = buildQuiz(topic, topics, addDays(today, 1));
    update((draft) => ({
      ...draft,
      quizzes: [...draft.quizzes.filter((item) => item.id !== quiz.id), quiz],
    }));
    setQuizId(quiz.id);
  };

  const addRemediation = () => {
    if (!topic) return;
    const prereq = remediationTopic(topic, topics);
    if (!prereq) return;
    update((draft) => ({
      ...draft,
      blocks: [
        ...draft.blocks,
        {
          id: makeId("block"),
          courseId: topic.courseId,
          topicId: prereq.id,
          title: `Remediate: ${prereq.title}`,
          date: addDays(today, 1),
          startMin: 18 * 60,
          durationMin: 45,
          kind: "remediation",
        },
      ],
    }));
    toast.success(`Remediation block added for “${prereq.title}”.`);
  };

  return (
    <>
      <Spread
        left={
          <Page paper="grid" decor="left" className="min-h-[820px] p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-trim-deep">Syllabus command</p>
                <h2 className="font-display text-[24px] leading-tight text-ink">Course tree &amp; mastery</h2>
                <p className="mt-0.5 font-hand text-lg text-ink-soft">dependencies, stages and remediation</p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button type="button" className={softBtn} onClick={() => setImportOpen(true)}>
                  <Sparkles className="h-3.5 w-3.5" aria-hidden /> Import syllabus
                </button>
                <button type="button" className={primaryBtn} onClick={() => setCourseDialog({ open: true })}>
                  <Plus className="h-3.5 w-3.5" aria-hidden /> Course
                </button>
              </div>
            </div>

            {!course ? (
              <div className="mt-8 grid place-items-center rounded-2xl border border-dashed border-trim/50 bg-paper/60 p-8 text-center">
                <StickerArt kind="bear" className="h-16 w-16" />
                <p className="mt-2 font-display text-lg text-ink">No courses yet</p>
                <p className="mt-1 max-w-sm text-[11px] leading-relaxed text-ink-soft">
                  Import a syllabus PDF or paste the text, and this page becomes a command centre: prerequisite tree, mastery
                  stages, crunch weeks and what-if grade math.
                </p>
                <div className="mt-3 flex gap-2">
                  <button type="button" className={primaryBtn} onClick={() => setImportOpen(true)}>Import a syllabus</button>
                  <button type="button" className={softBtn} onClick={() => setCourseDialog({ open: true })}>Add blank course</button>
                </div>
              </div>
            ) : (
              <>
                <div className="mt-3 flex gap-1 overflow-x-auto scroll-thin pb-1">
                  {data.courses.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => { setCourseId(item.id); setTopicId(""); }}
                      className={cn(
                        "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition",
                        item.id === course.id ? "border-trim-deep bg-paper text-ink shadow-sm" : "border-trim/35 bg-paper/60 text-ink-soft hover:bg-butter/30",
                      )}
                    >
                      <span className={cn("h-2 w-2 rounded-full", ACCENTS[item.accent].strip)} />
                      {item.code ?? item.name}
                    </button>
                  ))}
                </div>

                <div className="mt-3 rounded-2xl border border-trim/35 bg-paper/80 p-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display text-lg leading-tight text-ink">{course.name}</h3>
                      <p className="text-[11px] text-ink-soft">
                        {[course.code, course.term, course.kind === "exam" ? "exam based" : "project based"].filter(Boolean).join(" · ")}
                      </p>
                      {course.cardId ? (
                        <p className="mt-1 text-[10px] text-ink-soft">
                          Bound card: <span className="font-semibold text-ink">{data.cards.find((card) => card.id === course.cardId)?.title ?? "missing card"}</span>
                        </p>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-1">
                      <button type="button" className={softBtn + " !px-2"} onClick={() => setCourseDialog({ open: true, course })}>
                        <Pencil className="h-3 w-3" aria-hidden /> Edit
                      </button>
                      <button type="button" className={primaryBtn} onClick={() => setTopicDialog({ open: true })}>
                        <Plus className="h-3 w-3" aria-hidden /> Topic
                      </button>
                    </div>
                  </div>
                  <div className="mt-2 grid grid-cols-4 gap-1.5 text-center">
                    <Stat label="Mastery" value={`${derived.mastery}%`} />
                    <Stat label="Topics" value={String(topics.length)} />
                    <Stat label="Mastered" value={String([...derived.states.values()].filter((state) => state === "mastered").length)} />
                    <Stat label="Blocked" value={String([...derived.states.values()].filter((state) => state === "blocked").length)} />
                  </div>
                </div>

                <div className="mt-3">
                  <SectionTitle icon={Network} action={<span className="text-[10px] text-ink-soft">tap a topic</span>}>
                    Prerequisite tree
                  </SectionTitle>
                  {topics.length === 0 ? (
                    <EmptyNote className="mt-1.5">No topics yet. Add the first one to start the dependency map.</EmptyNote>
                  ) : (
                    <DependencyTree
                      topics={topics}
                      selectedId={topic?.id ?? ""}
                      states={derived.states}
                      graph={derived.graph}
                      onSelect={(id) => setTopicId(id)}
                    />
                  )}
                </div>

                {topic ? (
                  <div className="mt-3 rounded-2xl border border-trim/35 bg-paper/85 p-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink-soft">Week {topic.week} · selected topic</p>
                        <h4 className="truncate font-display text-base text-ink">{topic.title}</h4>
                      </div>
                      <div className="flex items-center gap-1">
                        <ToneChip tone={STATE_META[derived.states.get(topic.id) ?? "open"].tone}>
                          {STATE_META[derived.states.get(topic.id) ?? "open"].label}
                        </ToneChip>
                        <button type="button" className={softBtn + " !px-2"} onClick={() => setTopicDialog({ open: true, topic })}>
                          <Pencil className="h-3 w-3" aria-hidden />
                        </button>
                      </div>
                    </div>

                    <div className="mt-2">
                      <div className="flex items-center justify-between text-[10px] text-ink-soft">
                        <span>Mastery · {masteryPercent(topic)}%</span>
                        {topic.quizScore !== undefined ? <span>Last recall {Math.round(topic.quizScore * 100)}%</span> : null}
                      </div>
                      <ProgressBar value={masteryPercent(topic)} accent={course.accent} className="mt-1" />
                      <div className="mt-2 grid grid-cols-2 gap-1 sm:grid-cols-4">
                        {["Lecture", "Notes", "Practice", "Review"].map((label, index) => {
                          const done = topic.stage >= index + 1;
                          return (
                            <button
                              key={label}
                              type="button"
                              aria-pressed={done}
                              onClick={() => patchTopic(topic.id, { stage: topic.stage === index + 1 ? index : index + 1 })}
                              className={cn(
                                "rounded-lg border px-1.5 py-1 text-[10px] font-semibold transition",
                                done ? "border-[#a8c184] bg-matcha/55 text-[#3d5226]" : "border-trim/30 bg-paper text-ink-soft hover:bg-butter/30",
                              )}
                            >
                              {index + 1}. {label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {blockingPrereqs(topic, derived.byId).length > 0 ? (
                      <div className="mt-2 rounded-xl border border-[#e0a5a0] bg-strawberry/30 p-2">
                        <p className="flex items-start gap-1.5 text-[10px] leading-snug text-[#7c3330]">
                          <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
                          <span>
                            Held back by{" "}
                            <span className="font-bold">
                              {blockingPrereqs(topic, derived.byId).map((item) => item.title).join(", ")}
                            </span>
                            . Clear the prerequisite to unblock downstream topics.
                          </span>
                        </p>
                        <button type="button" className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-bold text-[#7c3330] underline decoration-dotted" onClick={addRemediation}>
                          <Wand2 className="h-3 w-3" aria-hidden /> Add a 45-minute remediation block
                        </button>
                      </div>
                    ) : null}

                    <div className="mt-2">
                      <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink-soft">Learning objectives</p>
                      <ul className="mt-1 space-y-1">
                        {topic.objectives.map((line, index) => (
                          <li key={`${line}-${index}`} className="flex items-start gap-1.5 text-[11px] text-ink">
                            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-trim" aria-hidden />
                            <span className="flex-1">{line}</span>
                            <button
                              type="button"
                              aria-label="Remove objective"
                              onClick={() => patchTopic(topic.id, { objectives: topic.objectives.filter((_, position) => position !== index) })}
                            >
                              <Trash2 className="h-3 w-3 text-ink-soft hover:text-[#7c3330]" />
                            </button>
                          </li>
                        ))}
                        {topic.objectives.length === 0 ? <li className="text-[11px] italic text-ink-soft">No objectives yet — paste one to power recall quizzes.</li> : null}
                      </ul>
                      <div className="mt-1 flex gap-1">
                        <input
                          value={objectiveDraft}
                          placeholder="Add an objective…"
                          aria-label="New learning objective"
                          onChange={(event) => setObjectiveDraft(event.target.value)}
                          onKeyDown={(event) => {
                            if (event.key !== "Enter") return;
                            const value = objectiveDraft.trim();
                            if (!value) return;
                            patchTopic(topic.id, { objectives: [...topic.objectives, value] });
                            setObjectiveDraft("");
                          }}
                          className={tinyInputCls}
                        />
                        <button
                          type="button"
                          className={softBtn + " shrink-0"}
                          onClick={() => {
                            const value = objectiveDraft.trim();
                            if (!value) return;
                            patchTopic(topic.id, { objectives: [...topic.objectives, value] });
                            setObjectiveDraft("");
                          }}
                        >
                          Add
                        </button>
                      </div>
                    </div>

                    <div className="mt-2">
                      <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink-soft">Prerequisites</p>
                      <div className="mt-1 flex flex-wrap items-center gap-1">
                        {topic.prereqIds.map((id) => {
                          const parent = derived.byId.get(id);
                          if (!parent) return null;
                          return (
                            <span key={id} className="inline-flex items-center gap-1 rounded-full border border-trim/40 bg-paper-deep px-2 py-0.5 text-[10px] font-medium text-ink">
                              {parent.title}
                              <button type="button" aria-label={`Remove prerequisite ${parent.title}`} onClick={() => patchTopic(topic.id, { prereqIds: topic.prereqIds.filter((entry) => entry !== id) })}>
                                ×
                              </button>
                            </span>
                          );
                        })}
                        {topics.length > 1 ? (
                          <select
                            aria-label="Add a prerequisite topic"
                            value={prereqDraft}
                            onChange={(event) => {
                              const value = event.target.value;
                              if (!value) return;
                              patchTopic(topic.id, { prereqIds: [...new Set([...topic.prereqIds, value])] });
                              setPrereqDraft("");
                            }}
                            className="rounded-full border border-dashed border-trim/50 bg-paper px-2 py-0.5 text-[10px] text-ink-soft"
                          >
                            <option value="">+ prerequisite</option>
                            {topics
                              .filter((item) => item.id !== topic.id && !topic.prereqIds.includes(item.id))
                              .map((item) => (
                                <option key={item.id} value={item.id}>{item.title}</option>
                              ))}
                          </select>
                        ) : null}
                      </div>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <button type="button" className={softBtn} onClick={createQuiz}>
                        <Sparkles className="h-3 w-3" aria-hidden /> Evening recall quiz
                      </button>
                      <SoftChip>est. {minutesToLabel(topic.estHours * 60)}</SoftChip>
                      {topic.remediation ? <ToneChip tone="red">remediation open</ToneChip> : null}
                    </div>
                  </div>
                ) : null}
              </>
            )}
          </Page>
        }
        right={
          <Page paper="grid" decor="right" className="min-h-[820px] p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-trim-deep">Grades &amp; crunch</p>
                <h2 className="font-display text-[24px] leading-tight text-ink">Deliverables &amp; what-if</h2>
                <p className="mt-0.5 font-hand text-lg text-ink-soft">weights, risk and required scores</p>
              </div>
              <button type="button" className={primaryBtn} disabled={!course} onClick={() => setDeliverableDialog({ open: true })}>
                <Plus className="h-3.5 w-3.5" aria-hidden /> Deliverable
              </button>
            </div>

            {!course ? (
              <EmptyNote className="mt-6">Add a course first — deliverables and grade math belong to a course.</EmptyNote>
            ) : (
              <>
                <div className="mt-3 grid grid-cols-3 gap-1.5">
                  <div className="rounded-xl border border-trim/35 bg-paper/80 p-2 text-center">
                    <p className="text-[9px] font-bold uppercase tracking-wide text-ink-soft">Standing</p>
                    <p className="font-display text-lg text-ink">{derived.summary.currentPercent === null ? "—" : `${derived.summary.currentPercent.toFixed(1)}%`}</p>
                    <p className="text-[10px] font-semibold text-trim-deep">{derived.summary.letter ?? "no scores"}</p>
                  </div>
                  <div className="rounded-xl border border-trim/35 bg-paper/80 p-2 text-center">
                    <p className="text-[9px] font-bold uppercase tracking-wide text-ink-soft">Remaining</p>
                    <p className="font-display text-lg text-ink">{derived.summary.remainingWeight}%</p>
                    <p className="text-[10px] text-ink-soft">of the grade</p>
                  </div>
                  <div className="rounded-xl border border-trim/35 bg-paper/80 p-2 text-center">
                    <p className="text-[9px] font-bold uppercase tracking-wide text-ink-soft">Weights</p>
                    <p className={cn("font-display text-lg", Math.abs(derived.summary.totalWeight - 100) > 1 ? "text-[#a3453d]" : "text-ink")}>
                      {derived.summary.totalWeight}%
                    </p>
                    <p className="text-[10px] text-ink-soft">{Math.abs(derived.summary.totalWeight - 100) > 1 ? "check weights" : "balanced"}</p>
                  </div>
                </div>

                <div className="mt-3">
                  <SectionTitle icon={ListChecks} action={<span className="text-[10px] text-ink-soft">{courseDeliverables.length} items</span>}>
                    Deliverables
                  </SectionTitle>
                  <ul className="mt-1.5 space-y-1.5">
                    {courseDeliverables.map((item) => {
                      const status = derived.schedule.statuses[item.id];
                      const overdue = !item.done && item.due < today;
                      return (
                        <li key={item.id} className="rounded-xl border border-trim/30 bg-paper/80 p-2">
                          <div className="flex items-start gap-1.5">
                            <PrettyCheckbox checked={item.done} label={`Mark ${item.title} submitted`} onChange={(next) => update((draft) => ({ ...draft, deliverables: draft.deliverables.map((entry) => (entry.id === item.id ? { ...entry, done: next } : entry)) }))} />
                            <div className="min-w-0 flex-1">
                              <p className={cn("truncate text-[11px] font-semibold text-ink", item.done && "text-ink-soft line-through")}>{item.title}</p>
                              <p className="flex flex-wrap items-center gap-x-1.5 text-[9px] text-ink-soft">
                                <span>{formatShort(item.due)}</span>
                                <span>· {item.weight}%</span>
                                <span>· {minutesToLabel(item.estHours * 60)}</span>
                                {overdue ? <span className="font-bold text-[#a3453d]">· overdue</span> : null}
                              </p>
                            </div>
                            <div className="flex shrink-0 items-center gap-1">
                              {item.done ? <ToneChip tone="done">Done</ToneChip> : status ? <ToneChip tone={STATUS_META[status.status].tone}>{status.label}</ToneChip> : null}
                              <button type="button" aria-label={`Edit ${item.title}`} className="rounded-full p-1 text-ink-soft hover:bg-butter/40" onClick={() => setDeliverableDialog({ open: true, item })}>
                                <Pencil className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                          <div className="mt-1 flex items-center gap-1.5">
                            <label className="flex items-center gap-1 text-[9px] font-semibold text-ink-soft">
                              score
                              <input
                                type="number"
                                min={0}
                                max={100}
                                value={item.score ?? ""}
                                placeholder="—"
                                aria-label={`Score for ${item.title}`}
                                onChange={(event) => {
                                  const value = event.target.value;
                                  update((draft) => ({
                                    ...draft,
                                    deliverables: draft.deliverables.map((entry) =>
                                      entry.id === item.id ? { ...entry, score: value === "" ? undefined : Math.max(0, Math.min(100, Number(value))) } : entry,
                                    ),
                                  }));
                                }}
                                className="w-14 rounded border border-trim/30 bg-paper px-1 py-0.5 text-center text-[10px]"
                              />
                              %
                            </label>
                            {status ? <span className="truncate text-[9px] text-ink-soft">{status.detail}</span> : null}
                          </div>
                        </li>
                      );
                    })}
                    {courseDeliverables.length === 0 ? <li><EmptyNote>No deliverables yet. Add the graded work to unlock what-if math.</EmptyNote></li> : null}
                  </ul>
                </div>

                <div className="mt-3">
                  <SectionTitle icon={Target}>What-if grade math</SectionTitle>
                  <div className="mt-1.5 rounded-xl border border-trim/35 bg-paper/85 p-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="flex flex-1 items-center gap-2 text-[10px] font-semibold text-ink-soft">
                        target
                        <input
                          type="range"
                          min={60}
                          max={100}
                          value={target}
                          aria-label="Target final grade"
                          onChange={(event) => setTarget(Number(event.target.value))}
                          className="h-1.5 flex-1 accent-[#a67e56]"
                        />
                        <span className="w-9 text-right font-display text-sm text-ink">{target}%</span>
                      </label>
                      {derived.projection.requiredPercent !== null ? (
                        <ToneChip tone={derived.projection.possible ? "green" : "red"}>
                          need {derived.projection.requiredPercent.toFixed(1)}% avg
                        </ToneChip>
                      ) : null}
                    </div>
                    <p className={cn("mt-1.5 text-[11px] leading-snug", derived.projection.possible ? "text-ink" : "text-[#a3453d]")}>{derived.projection.message}</p>
                    {derived.summary.remainingItems.length > 0 ? (
                      <ul className="mt-1.5 space-y-0.5">
                        {derived.summary.remainingItems.map((item) => {
                          const need = pointNeed(
                            courseDeliverables.find((entry) => entry.id === item.id) ?? item,
                            derived.summary.remainingWeight,
                            derived.summary.earnedPoints,
                            target,
                          );
                          return (
                            <li key={item.id} className="flex items-center justify-between gap-2 text-[10px]">
                              <span className="truncate text-ink-soft">{item.title}</span>
                              <span className="shrink-0 font-semibold text-ink">
                                {need === null ? "graded" : need >= 100 && !derived.projection.possible ? "—" : `≥ ${need.toFixed(0)}%`}
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    ) : null}
                  </div>
                </div>

                <div className="mt-3">
                  <SectionTitle icon={CalendarDays}>Cross-course crunch heatmap</SectionTitle>
                  <div className="mt-1.5 rounded-xl border border-trim/35 bg-paper/80 p-2">
                    <div className="grid grid-cols-5 gap-1">
                      {derived.weeks.map((start) => {
                        const key = weekKeyOf(start);
                        const items = data.deliverables.filter((entry) => weekKeyOf(entry.due) === key);
                        const collision = derived.crunch.collisionWeeks.has(key);
                        const count = items.length;
                        const tone = collision ? "bg-strawberry/70 border-[#d98f88]" : count > 0 ? "bg-butter/70 border-[#e4c878]" : "bg-paper border-trim/25";
                        return (
                          <div
                            key={start}
                            className={cn("rounded-lg border p-1 text-center", tone)}
                            title={items.map((entry) => `${entry.title} · ${formatShort(entry.due)}`).join("\n") || "No deadlines"}
                          >
                            <p className="text-[9px] font-bold text-ink">{formatShort(start)}</p>
                            <p className="text-[10px] font-semibold text-ink-soft">{count === 0 ? "—" : `${count} due`}</p>
                            {collision ? <p className="text-[8px] font-bold uppercase text-[#7c3330]">crunch</p> : null}
                          </div>
                        );
                      })}
                    </div>
                    <p className="mt-1.5 text-[10px] leading-snug text-ink-soft">
                      Two or more deadlines inside 48 hours mark a crunch week. The scheduler pulls prep blocks one to two weeks
                      earlier for those items.
                    </p>
                    {derived.crunch.crunched.size > 0 ? (
                      <p className="mt-1 text-[10px] font-semibold text-[#7c3330]">{derived.crunch.crunched.size} items sit in a collision window.</p>
                    ) : null}
                  </div>
                </div>

                {Math.abs(derived.summary.totalWeight - 100) > 1 ? (
                  <div className="mt-3 rounded-xl border border-[#e4c878] bg-butter/40 p-2 text-[10px] text-[#6b5218]">
                    Weights add up to {derived.summary.totalWeight}%. Adjust them so the what-if math reflects your real syllabus.
                  </div>
                ) : null}
              </>
            )}
          </Page>
        }
      />

      <SyllabusImportDialog open={importOpen} onOpenChange={setImportOpen} onSaved={(id) => { setCourseId(id); setTopicId(""); }} />
      {courseDialog.open ? (
        <CourseDialog
          key={courseDialog.course?.id ?? "new-course"}
          open={courseDialog.open}
          course={courseDialog.course}
          onOpenChange={(open) => setCourseDialog({ open, course: open ? courseDialog.course : undefined })}
          onSaved={(id) => setCourseId(id)}
        />
      ) : null}
      {topicDialog.open ? (
        <TopicDialog
          key={topicDialog.topic?.id ?? "new-topic"}
          open={topicDialog.open}
          courseId={course?.id ?? ""}
          topic={topicDialog.topic}
          topics={topics}
          onOpenChange={(open) => setTopicDialog({ open, topic: open ? topicDialog.topic : undefined })}
        />
      ) : null}
      {deliverableDialog.open ? (
        <DeliverableDialog
          key={deliverableDialog.item?.id ?? "new-deliverable"}
          open={deliverableDialog.open}
          courseId={course?.id ?? ""}
          item={deliverableDialog.item}
          onOpenChange={(open) => setDeliverableDialog({ open, item: open ? deliverableDialog.item : undefined })}
        />
      ) : null}
      <QuizDialog quizId={quizId} open={Boolean(quizId)} onOpenChange={(open) => !open && setQuizId(null)} />
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-trim/25 bg-paper/70 px-1 py-1">
      <p className="text-[8px] font-bold uppercase tracking-wide text-ink-soft">{label}</p>
      <p className="font-display text-sm text-ink">{value}</p>
    </div>
  );
}

function DependencyTree({
  topics,
  selectedId,
  states,
  graph,
  onSelect,
}: {
  topics: Topic[];
  selectedId: string;
  states: Map<string, TopicState>;
  graph: ReturnType<typeof buildTopicGraph>;
  onSelect: (id: string) => void;
}) {
  const NODE_W = 164;
  const NODE_H = 82;
  const GAP_X = 52;
  const GAP_Y = 12;
  const PAD = 10;
  const maxDepth = Math.max(0, ...graph.nodes.map((node) => node.depth));
  const rowsByDepth = new Map<number, number>();
  for (const node of graph.nodes) rowsByDepth.set(node.depth, Math.max(rowsByDepth.get(node.depth) ?? 0, node.row + 1));
  const maxRows = Math.max(1, ...rowsByDepth.values());
  const width = PAD * 2 + (maxDepth + 1) * NODE_W + maxDepth * GAP_X;
  const height = PAD * 2 + maxRows * NODE_H + (maxRows - 1) * GAP_Y;
  const positions = new Map(
    graph.nodes.map((node) => [node.id, { x: PAD + node.depth * (NODE_W + GAP_X), y: PAD + node.row * (NODE_H + GAP_Y) }]),
  );

  return (
    <div className="mt-1.5 overflow-x-auto scroll-thin rounded-xl border border-trim/30 bg-paper/60 p-1">
      <div className="relative" style={{ width, height, minWidth: width }}>
        <svg className="pointer-events-none absolute inset-0" width={width} height={height} aria-hidden>
          {graph.edges.map((edge) => {
            const from = positions.get(edge.from);
            const to = positions.get(edge.to);
            if (!from || !to) return null;
            const x1 = from.x + NODE_W;
            const y1 = from.y + NODE_H / 2;
            const x2 = to.x;
            const y2 = to.y + NODE_H / 2;
            const mid = (x1 + x2) / 2;
            const parent = topics.find((item) => item.id === edge.from);
            const weak = !parent || parent.stage < 2 || parent.remediation;
            return (
              <path
                key={`${edge.from}-${edge.to}`}
                d={`M${x1} ${y1} C ${mid} ${y1}, ${mid} ${y2}, ${x2} ${y2}`}
                fill="none"
                stroke={weak ? "#cf7c74" : "#c69c72"}
                strokeWidth={1.6}
                strokeDasharray={weak ? "4 3" : undefined}
              />
            );
          })}
        </svg>
        {graph.nodes.map((node) => {
          const item = topics.find((entry) => entry.id === node.id);
          if (!item) return null;
          const position = positions.get(node.id);
          if (!position) return null;
          const state = states.get(node.id) ?? "open";
          return (
            <button
              key={node.id}
              type="button"
              onClick={() => onSelect(node.id)}
              className={cn(
                "absolute rounded-xl border p-1.5 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md",
                STATE_META[state].node,
                selectedId === node.id && "ring-2 ring-trim-deep ring-offset-1 ring-offset-paper",
              )}
              style={{ left: position.x, top: position.y, width: NODE_W, height: NODE_H }}
            >
              <div className="flex items-center justify-between text-[8px] font-bold uppercase tracking-wide text-ink-soft">
                <span>wk {item.week}</span>
                <span>{STATE_META[state].label}</span>
              </div>
              <p className="mt-0.5 line-clamp-2 text-[10px] font-semibold leading-tight text-ink">{item.title}</p>
              <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-white/70">
                <div className={cn("h-full", ACCENTS["matcha"].strip)} style={{ width: `${masteryPercent(item)}%` }} />
              </div>
              <div className="mt-0.5 flex items-center justify-between text-[8px] text-ink-soft">
                <span>{masteryPercent(item)}%</span>
                {item.remediation ? <span className="font-bold text-[#a3453d]">remediate</span> : null}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function CourseDialog({
  open,
  course,
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  course?: Course;
  onOpenChange: (open: boolean) => void;
  onSaved: (id: string) => void;
}) {
  const { data, update } = usePlanner();
  const [name, setName] = useState(course?.name ?? "");
  const [code, setCode] = useState(course?.code ?? "");
  const [term, setTerm] = useState(course?.term ?? "");
  const [kind, setKind] = useState<CourseKind>(course?.kind ?? "project");
  const [accent, setAccent] = useState<Pastel>(course?.accent ?? "matcha");
  const [cardId, setCardId] = useState(course?.cardId ?? "");
  const [confirmDelete, setConfirmDelete] = useState(false);
  if (!data) return null;

  const save = () => {
    if (!name.trim()) return;
    if (course) {
      update((draft) => ({
        ...draft,
        courses: draft.courses.map((entry) =>
          entry.id === course.id ? { ...entry, name: name.trim(), code: code.trim() || undefined, term: term.trim() || undefined, kind, accent, cardId: cardId || undefined } : entry,
        ),
      }));
      onSaved(course.id);
    } else {
      const id = makeId("course");
      update((draft) => ({
        ...draft,
        courses: [...draft.courses, { id, name: name.trim(), code: code.trim() || undefined, term: term.trim() || undefined, kind, accent, cardId: cardId || undefined, createdAt: todayIso() }],
      }));
      onSaved(id);
    }
    onOpenChange(false);
  };

  const remove = () => {
    if (!course) return;
    update((draft) => ({
      ...draft,
      courses: draft.courses.filter((entry) => entry.id !== course.id),
      topics: draft.topics.filter((entry) => entry.courseId !== course.id),
      deliverables: draft.deliverables.filter((entry) => entry.courseId !== course.id),
      quizzes: draft.quizzes.filter((entry) => entry.courseId !== course.id),
      quizResults: draft.quizResults.filter((entry) => entry.courseId !== course.id),
      blocks: draft.blocks.filter((entry) => entry.courseId !== course.id),
      cards: draft.cards.map((card) => (card.courseId === course.id ? { ...card, courseId: undefined } : card)),
    }));
    toast.success("Course removed.");
    onOpenChange(false);
  };

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={course ? "Edit course" : "Add a course"}
      description="Course details drive the accent colour, grade math and bound hub card."
      footer={
        <>
          {course ? (
            confirmDelete ? (
              <button type="button" className={dangerBtn} onClick={remove}>Delete course and its topics</button>
            ) : (
              <button type="button" className={dangerBtn} onClick={() => setConfirmDelete(true)}>Delete</button>
            )
          ) : null}
          <button type="button" className={softBtn} onClick={() => onOpenChange(false)}>Cancel</button>
          <button type="button" className={primaryBtn} onClick={save} disabled={!name.trim()}>{course ? "Save" : "Add course"}</button>
        </>
      }
    >
      <Field label="Course name">
        <input className={inputCls} value={name} placeholder="Design Systems Studio" onChange={(event) => setName(event.target.value)} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Code">
          <input className={inputCls} value={code} placeholder="DES 320" onChange={(event) => setCode(event.target.value)} />
        </Field>
        <Field label="Term">
          <input className={inputCls} value={term} placeholder="Fall 2026" onChange={(event) => setTerm(event.target.value)} />
        </Field>
        <Field label="Type">
          <select className={inputCls} value={kind} onChange={(event) => setKind(event.target.value as CourseKind)}>
            <option value="project">Project / output based</option>
            <option value="exam">Exam based</option>
          </select>
        </Field>
        <Field label="Bound hub card">
          <select className={inputCls} value={cardId} onChange={(event) => setCardId(event.target.value)}>
            <option value="">No card</option>
            {data.cards.map((card) => (
              <option key={card.id} value={card.id}>{card.title}</option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="Accent">
        <div className="flex items-center gap-2">
          <AccentPicker value={accent} onChange={setAccent} />
          <span className="text-[11px] text-ink-soft">{ACCENTS[accent].label}</span>
        </div>
      </Field>
      {course && confirmDelete ? <InlineError>Deleting removes this course&apos;s topics, deliverables, quizzes and study blocks.</InlineError> : null}
    </FormDialog>
  );
}

function TopicDialog({
  open,
  courseId,
  topic,
  topics,
  onOpenChange,
}: {
  open: boolean;
  courseId: string;
  topic?: Topic;
  topics: Topic[];
  onOpenChange: (open: boolean) => void;
}) {
  const { update } = usePlanner();
  const [title, setTitle] = useState(topic?.title ?? "");
  const [week, setWeek] = useState(topic?.week ?? 1);
  const [hours, setHours] = useState(topic?.estHours ?? 2);
  const [objectives, setObjectives] = useState((topic?.objectives ?? []).join("\n"));
  const [prereqIds, setPrereqIds] = useState<string[]>(topic?.prereqIds ?? []);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const save = () => {
    if (!title.trim()) return;
    const payload = {
      title: title.trim(),
      week: Math.max(1, Math.round(week)),
      estHours: Math.max(0.5, hours),
      objectives: objectives.split("\n").map((line) => line.trim()).filter(Boolean),
      prereqIds: prereqIds.filter((id) => id !== topic?.id),
    };
    if (topic) {
      update((draft) => ({ ...draft, topics: draft.topics.map((entry) => (entry.id === topic.id ? { ...entry, ...payload } : entry)) }));
    } else {
      update((draft) => ({
        ...draft,
        topics: [...draft.topics, { id: makeId("topic"), courseId, stage: 0, ...payload }],
      }));
    }
    onOpenChange(false);
  };

  const remove = () => {
    if (!topic) return;
    update((draft) => ({
      ...draft,
      topics: draft.topics
        .filter((entry) => entry.id !== topic.id)
        .map((entry) => ({ ...entry, prereqIds: entry.prereqIds.filter((id) => id !== topic.id) })),
      quizzes: draft.quizzes.filter((entry) => entry.topicId !== topic.id),
      quizResults: draft.quizResults.filter((entry) => entry.topicId !== topic.id),
    }));
    onOpenChange(false);
  };

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={topic ? "Edit topic" : "Add a topic"}
      description="Topics carry objectives, mastery stages and prerequisite links."
      footer={
        <>
          {topic ? (
            confirmDelete ? (
              <button type="button" className={dangerBtn} onClick={remove}>Delete topic</button>
            ) : (
              <button type="button" className={dangerBtn} onClick={() => setConfirmDelete(true)}>Delete</button>
            )
          ) : null}
          <button type="button" className={softBtn} onClick={() => onOpenChange(false)}>Cancel</button>
          <button type="button" className={primaryBtn} onClick={save} disabled={!title.trim()}>{topic ? "Save topic" : "Add topic"}</button>
        </>
      }
    >
      <Field label="Topic title">
        <input className={inputCls} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Motion & timing" />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Week">
          <input type="number" min={1} max={52} className={inputCls} value={week} onChange={(event) => setWeek(Number(event.target.value) || 1)} />
        </Field>
        <Field label="Estimated study hours">
          <input type="number" min={0.5} step={0.5} className={inputCls} value={hours} onChange={(event) => setHours(Number(event.target.value) || 1)} />
        </Field>
      </div>
      <Field label="Learning objectives" hint="One per line — these power the recall quiz generator.">
        <textarea className={inputCls} rows={4} value={objectives} onChange={(event) => setObjectives(event.target.value)} />
      </Field>
      <Field label="Prerequisites" hint="Downstream topics stay blocked until these reach Practice.">
        <div className="grid max-h-40 gap-1 overflow-y-auto scroll-thin rounded-xl border border-trim/30 bg-paper p-2">
          {topics.filter((entry) => entry.id !== topic?.id).length === 0 ? (
            <p className="text-[11px] italic text-ink-soft">Add more topics first to link dependencies.</p>
          ) : null}
          {topics
            .filter((entry) => entry.id !== topic?.id)
            .map((entry) => (
              <label key={entry.id} className="flex items-center gap-2 text-[11px] text-ink">
                <input
                  type="checkbox"
                  className="h-3.5 w-3.5 accent-[#a67e56]"
                  checked={prereqIds.includes(entry.id)}
                  onChange={(event) =>
                    setPrereqIds((current) => (event.target.checked ? [...new Set([...current, entry.id])] : current.filter((id) => id !== entry.id)))
                  }
                />
                {entry.title} <span className="text-ink-soft">· wk {entry.week}</span>
              </label>
            ))}
        </div>
      </Field>
    </FormDialog>
  );
}

function DeliverableDialog({
  open,
  courseId,
  item,
  onOpenChange,
}: {
  open: boolean;
  courseId: string;
  item?: Deliverable;
  onOpenChange: (open: boolean) => void;
}) {
  const { update, today } = usePlanner();
  const [title, setTitle] = useState(item?.title ?? "");
  const [category, setCategory] = useState(item?.category ?? "assignment");
  const [due, setDue] = useState(item?.due ?? today);
  const [weight, setWeight] = useState(item?.weight ?? 10);
  const [hours, setHours] = useState(item?.estHours ?? 3);
  const [score, setScore] = useState(item?.score === undefined ? "" : String(item.score));
  const [done, setDone] = useState(item?.done ?? false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const save = () => {
    if (!title.trim()) return;
    const numericScore = Number(score);
    const parsedScore = score.trim() === "" || !Number.isFinite(numericScore) ? undefined : Math.max(0, Math.min(100, numericScore));
    const payload = {
      title: title.trim(),
      category,
      due,
      weight: Math.max(0, Math.min(100, weight)),
      estHours: Math.max(0.5, hours),
      score: parsedScore,
      done,
    };
    if (item) {
      update((draft) => ({ ...draft, deliverables: draft.deliverables.map((entry) => (entry.id === item.id ? { ...entry, ...payload } : entry)) }));
    } else {
      update((draft) => ({
        ...draft,
        deliverables: [...draft.deliverables, { id: makeId("del"), courseId, ...payload }],
      }));
    }
    onOpenChange(false);
  };

  const remove = () => {
    if (!item) return;
    update((draft) => ({ ...draft, deliverables: draft.deliverables.filter((entry) => entry.id !== item.id) }));
    onOpenChange(false);
  };

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={item ? "Edit deliverable" : "Add a deliverable"}
      description="Weight and estimated hours feed the scheduler and what-if grade math."
      footer={
        <>
          {item ? (
            confirmDelete ? (
              <button type="button" className={dangerBtn} onClick={remove}>Delete</button>
            ) : (
              <button type="button" className={dangerBtn} onClick={() => setConfirmDelete(true)}>Delete</button>
            )
          ) : null}
          <button type="button" className={softBtn} onClick={() => onOpenChange(false)}>Cancel</button>
          <button type="button" className={primaryBtn} onClick={save} disabled={!title.trim()}>{item ? "Save" : "Add"}</button>
        </>
      }
    >
      <Field label="Title">
        <input className={inputCls} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Component library v1" />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Category">
          <select className={inputCls} value={category} onChange={(event) => setCategory(event.target.value)}>
            <option value="assignment">Assignment</option>
            <option value="project">Project</option>
            <option value="exam">Exam / quiz</option>
            <option value="writing">Writing</option>
          </select>
        </Field>
        <Field label="Due date">
          <input type="date" className={inputCls} value={due} onChange={(event) => setDue(event.target.value)} />
        </Field>
        <Field label="Weight (%)">
          <input type="number" min={0} max={100} className={inputCls} value={weight} onChange={(event) => setWeight(Number(event.target.value) || 0)} />
        </Field>
        <Field label="Estimated hours">
          <input type="number" min={0.5} step={0.5} className={inputCls} value={hours} onChange={(event) => setHours(Number(event.target.value) || 1)} />
        </Field>
        <Field label="Score (%)" hint="Leave blank until it is graded.">
          <input type="number" min={0} max={100} className={inputCls} value={score} onChange={(event) => setScore(event.target.value)} />
        </Field>
        <Field label="Submitted">
          <label className="flex h-[38px] items-center gap-2 text-xs text-ink">
            <PrettyCheckbox checked={done} label="Mark submitted" onChange={setDone} />
            {done ? "Marked as submitted" : "Still to submit"}
          </label>
        </Field>
      </div>
    </FormDialog>
  );
}
