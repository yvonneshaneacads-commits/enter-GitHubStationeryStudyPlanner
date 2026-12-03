"use client";

import { useState } from "react";
import { FileUp, ListChecks, Loader2, Sparkles, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { usePlanner } from "@/lib/planner/store";
import { parseSyllabus, type SyllabusParse } from "@/lib/planner/parser";
import { buildQuiz, quizDateForWeek } from "@/lib/planner/quiz";
import { makeId } from "@/lib/planner/storage";
import type { Course, CourseKind, Deliverable, Pastel, Topic } from "@/lib/planner/types";
import { ACCENTS, AccentPicker } from "./ui";
import { FormDialog, Field, InlineError, inputCls, primaryBtn, softBtn, tinyInputCls } from "./form";

async function extractPdfText(file: File): Promise<string> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdf.worker.min.mjs", document.baseURI).href;
  const buffer = await file.arrayBuffer();
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(buffer) }).promise;
  const pages: string[] = [];
  for (let index = 1; index <= pdf.numPages; index += 1) {
    const page = await pdf.getPage(index);
    const content = await page.getTextContent();
    let line = "";
    for (const item of content.items) {
      if (!("str" in item)) continue;
      line += item.str;
      if ("hasEOL" in item && item.hasEOL) {
        pages.push(line);
        line = "";
      } else {
        line += " ";
      }
    }
    if (line.trim()) pages.push(line);
  }
  return pages.join("\n");
}

interface TopicDraft {
  include: boolean;
  title: string;
  week: number;
  objectives: string[];
  estHours: number;
}

interface DeliverableDraft {
  include: boolean;
  title: string;
  due: string;
  weight: number;
  estHours: number;
  category: string;
}

export function SyllabusImportDialog({
  open,
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved?: (courseId: string) => void;
}) {
  const { data, update, today } = usePlanner();
  const [step, setStep] = useState<"input" | "review">("input");
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [courseName, setCourseName] = useState("");
  const [term, setTerm] = useState("");
  const [kind, setKind] = useState<CourseKind>("project");
  const [accent, setAccent] = useState<Pastel>("matcha");
  const [topicDrafts, setTopicDrafts] = useState<TopicDraft[]>([]);
  const [deliverableDrafts, setDeliverableDrafts] = useState<DeliverableDraft[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);

  const reset = () => {
    setStep("input");
    setText("");
    setError(null);
    setPdfBusy(false);
    setCourseName("");
    setTerm("");
    setKind("project");
    setAccent("matcha");
    setTopicDrafts([]);
    setDeliverableDrafts([]);
    setWarnings([]);
  };

  const applyParse = (source: string) => {
    const result: SyllabusParse = parseSyllabus(source, today);
    if (!source.trim()) {
      setError("Paste a syllabus first, or upload a text-based PDF.");
      return;
    }
    setCourseName(result.courseName);
    setTerm(result.term);
    setWarnings(result.warnings);
    setTopicDrafts(
      result.topics.map((topic) => ({
        include: true,
        title: topic.title,
        week: topic.week,
        objectives: topic.objectives,
        estHours: topic.estHours,
      })),
    );
    setDeliverableDrafts(
      result.deliverables.map((item) => ({
        include: true,
        title: item.title,
        due: item.due,
        weight: item.weight,
        estHours: item.estHours,
        category: item.category,
      })),
    );
    setError(null);
    setStep("review");
    if (result.topics.length === 0 && result.deliverables.length === 0) {
      setError("Nothing recognisable was found. Try adding “Week 1 — Topic” lines and dated deliverables, or save the course and add topics by hand.");
    }
  };

  const onPdf = async (file: File | undefined) => {
    if (!file) return;
    setPdfBusy(true);
    setError(null);
    try {
      const extracted = await extractPdfText(file);
      if (!extracted.trim()) {
        setError("That PDF has no selectable text — it may be a scan. Paste the syllabus text instead.");
        setPdfBusy(false);
        return;
      }
      setText(extracted);
      applyParse(extracted);
    } catch {
      setError("Could not read that PDF. Text-based PDFs work; scanned images need a paste-in instead.");
    } finally {
      setPdfBusy(false);
    }
  };

  const save = () => {
    if (!data) return;
    const courseId = makeId("course");
    const course: Course = {
      id: courseId,
      name: courseName.trim() || "Imported course",
      term: term.trim() || undefined,
      kind,
      accent,
      createdAt: today,
    };
    const topics: Topic[] = topicDrafts
      .filter((draft) => draft.include)
      .map((draft) => ({
        id: makeId("topic"),
        courseId,
        title: draft.title.trim() || "Untitled topic",
        week: Math.max(1, Math.round(draft.week) || 1),
        objectives: draft.objectives.map((line) => line.trim()).filter(Boolean),
        prereqIds: [],
        stage: 0,
        estHours: draft.estHours,
      }));
    const deliverables: Deliverable[] = deliverableDrafts
      .filter((draft) => draft.include)
      .map((draft) => ({
        id: makeId("del"),
        courseId,
        title: draft.title.trim() || "Untitled deliverable",
        category: draft.category,
        due: draft.due,
        weight: Math.max(0, Math.min(100, draft.weight)),
        estHours: Math.max(0.5, draft.estHours),
        done: false,
      }));
    const quizzes = topics
      .filter((topic) => topic.objectives.length > 0)
      .map((topic) => buildQuiz(topic, topics, quizDateForWeek(topic.week, today)));

    update((draft) => ({
      ...draft,
      courses: [...draft.courses, course],
      topics: [...draft.topics, ...topics],
      deliverables: [...draft.deliverables, ...deliverables],
      quizzes: [...draft.quizzes.filter((quiz) => !quizzes.some((next) => next.id === quiz.id)), ...quizzes],
    }));
    toast.success(`${course.name} saved with ${topics.length} topics and ${deliverables.length} deliverables.`);
    onSaved?.(courseId);
    reset();
    onOpenChange(false);
  };

  const selectedTopics = topicDrafts.filter((draft) => draft.include).length;
  const selectedDeliverables = deliverableDrafts.filter((draft) => draft.include).length;

  return (
    <FormDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) reset();
        onOpenChange(next);
      }}
      title={step === "input" ? "Add a course from a syllabus" : "Review the parsed syllabus"}
      description={
        step === "input"
          ? "Paste the syllabus text or upload a text-based PDF. Parsing runs locally with pattern rules, never on a server."
          : "Everything stays editable. Untick anything you do not want; nothing is saved until you confirm."
      }
      wide
      footer={
        step === "input" ? (
          <>
            <button type="button" className={softBtn} onClick={() => onOpenChange(false)}>Cancel</button>
            <button type="button" className={primaryBtn} onClick={() => applyParse(text)} disabled={pdfBusy}>
              <Sparkles className="h-3.5 w-3.5" aria-hidden /> Parse syllabus
            </button>
          </>
        ) : (
          <>
            <button type="button" className={softBtn} onClick={() => setStep("input")}>Back</button>
            <button type="button" className={primaryBtn} onClick={save}>
              Save course · {selectedTopics} topics · {selectedDeliverables} items
            </button>
          </>
        )
      }
    >
      {step === "input" ? (
        <>
          <div className="rounded-xl border border-trim/30 bg-paper-deep/40 p-3">
            <p className="text-[11px] font-semibold text-ink">What parses well</p>
            <ul className="mt-1 list-inside list-disc space-y-0.5 text-[11px] text-ink-soft">
              <li>“Week 3 — Motion &amp; Timing” headings with bullet objectives underneath</li>
              <li>Deliverables on one line with a date, e.g. “Project 2 due Oct 12 — 25% — 6 hours”</li>
              <li>Ordinary text-based PDFs from your LMS</li>
            </ul>
          </div>

          <Field label="Syllabus text">
            <textarea
              value={text}
              rows={9}
              placeholder={"Design Systems Studio\nFall 2026\n\nWeek 1 — Foundations & Tokens\n• Define a semantic token system\n\nComponent library due Oct 12 — 25%"}
              onChange={(event) => setText(event.target.value)}
              className={cn(inputCls, "font-mono text-[11px] leading-relaxed")}
            />
          </Field>

          <label className={cn("flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-trim/50 bg-paper-deep/30 px-3 py-3 text-xs font-semibold text-ink-soft transition hover:bg-butter/30", pdfBusy && "pointer-events-none opacity-60")}>
            {pdfBusy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <FileUp className="h-4 w-4" aria-hidden />}
            {pdfBusy ? "Reading the PDF…" : "Upload a syllabus PDF"}
            <input type="file" accept="application/pdf" className="sr-only" onChange={(event) => void onPdf(event.target.files?.[0])} />
          </label>

          <p className="text-[10px] text-ink-soft">
            Scanned or photographed PDFs have no text layer, so they cannot be parsed — paste the text instead.
          </p>
          {error ? <InlineError>{error}</InlineError> : null}
        </>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Course name">
              <input className={inputCls} value={courseName} onChange={(event) => setCourseName(event.target.value)} />
            </Field>
            <Field label="Term">
              <input className={inputCls} value={term} placeholder="Fall 2026" onChange={(event) => setTerm(event.target.value)} />
            </Field>
            <Field label="Course type">
              <select className={inputCls} value={kind} onChange={(event) => setKind(event.target.value as CourseKind)}>
                <option value="project">Project / output based</option>
                <option value="exam">Exam based</option>
              </select>
            </Field>
            <Field label="Accent">
              <div className="flex h-[38px] items-center gap-2 rounded-xl border border-trim/40 bg-paper px-3">
                <AccentPicker value={accent} onChange={setAccent} size="sm" />
                <span className="text-[11px] text-ink-soft">{ACCENTS[accent].label}</span>
              </div>
            </Field>
          </div>

          {warnings.length > 0 ? (
            <div className="rounded-xl border border-[#e4c878] bg-butter/35 p-2.5">
              <p className="flex items-center gap-1.5 text-[11px] font-bold text-[#6b5218]">
                <TriangleAlert className="h-3.5 w-3.5" aria-hidden /> Check before saving
              </p>
              <ul className="mt-1 list-inside list-disc space-y-0.5 text-[10px] text-[#6b5218]">
                {warnings.map((warning) => (
                  <li key={warning}>{warning}</li>
                ))}
              </ul>
            </div>
          ) : null}

          <section>
            <div className="flex items-center justify-between">
              <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-ink-soft">
                <ListChecks className="h-3.5 w-3.5" aria-hidden /> Topics ({topicDrafts.length})
              </p>
              <button
                type="button"
                className="text-[10px] font-bold text-trim-deep"
                onClick={() => setTopicDrafts((current) => [...current, { include: true, title: "", week: current.length + 1, objectives: [], estHours: 2 }])}
              >
                + Add topic
              </button>
            </div>
            <ul className="mt-1.5 space-y-1.5">
              {topicDrafts.map((draft, index) => (
                <li key={index} className={cn("rounded-xl border p-2", draft.include ? "border-trim/35 bg-paper/80" : "border-trim/20 bg-paper-deep/30 opacity-70")}>
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      aria-label={`Include topic ${draft.title || index + 1}`}
                      checked={draft.include}
                      onChange={(event) => setTopicDrafts((current) => current.map((entry, position) => (position === index ? { ...entry, include: event.target.checked } : entry)))}
                      className="h-3.5 w-3.5 accent-[#a67e56]"
                    />
                    <input
                      value={draft.title}
                      aria-label="Topic title"
                      placeholder="Topic title"
                      onChange={(event) => setTopicDrafts((current) => current.map((entry, position) => (position === index ? { ...entry, title: event.target.value } : entry)))}
                      className={tinyInputCls}
                    />
                    <label className="flex shrink-0 items-center gap-1 text-[10px] text-ink-soft">
                      wk
                      <input
                        type="number"
                        min={1}
                        max={52}
                        value={draft.week}
                        aria-label="Topic week"
                        onChange={(event) => setTopicDrafts((current) => current.map((entry, position) => (position === index ? { ...entry, week: Number(event.target.value) || 1 } : entry)))}
                        className="w-11 rounded border border-trim/30 bg-paper px-1 py-0.5 text-center text-[11px]"
                      />
                    </label>
                  </div>
                  <details className="mt-1">
                    <summary className="cursor-pointer text-[10px] text-ink-soft">
                      {draft.objectives.length} objectives · hours {draft.estHours}
                    </summary>
                    <div className="mt-1 grid gap-1">
                      <textarea
                        value={draft.objectives.join("\n")}
                        rows={3}
                        aria-label="Topic objectives, one per line"
                        onChange={(event) =>
                          setTopicDrafts((current) =>
                            current.map((entry, position) =>
                              position === index ? { ...entry, objectives: event.target.value.split("\n").filter((line) => line.trim()) } : entry,
                            ),
                          )
                        }
                        className={cn(tinyInputCls, "resize-y")}
                      />
                      <label className="flex items-center gap-1 text-[10px] text-ink-soft">
                        Estimated study hours
                        <input
                          type="number"
                          min={0.5}
                          step={0.5}
                          value={draft.estHours}
                          onChange={(event) => setTopicDrafts((current) => current.map((entry, position) => (position === index ? { ...entry, estHours: Number(event.target.value) || 1 } : entry)))}
                          className="w-14 rounded border border-trim/30 bg-paper px-1 py-0.5 text-center text-[11px]"
                        />
                      </label>
                    </div>
                  </details>
                </li>
              ))}
              {topicDrafts.length === 0 ? <li className="text-[11px] italic text-ink-soft">No topics detected — add them by hand or after saving.</li> : null}
            </ul>
          </section>

          <section>
            <div className="flex items-center justify-between">
              <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-ink-soft">
                <ListChecks className="h-3.5 w-3.5" aria-hidden /> Deliverables ({deliverableDrafts.length})
              </p>
              <button
                type="button"
                className="text-[10px] font-bold text-trim-deep"
                onClick={() => setDeliverableDrafts((current) => [...current, { include: true, title: "", due: today, weight: 10, estHours: 3, category: "assignment" }])}
              >
                + Add deliverable
              </button>
            </div>
            <ul className="mt-1.5 space-y-1.5">
              {deliverableDrafts.map((draft, index) => (
                <li key={index} className={cn("rounded-xl border p-2", draft.include ? "border-trim/35 bg-paper/80" : "border-trim/20 bg-paper-deep/30 opacity-70")}>
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      aria-label={`Include deliverable ${draft.title || index + 1}`}
                      checked={draft.include}
                      onChange={(event) => setDeliverableDrafts((current) => current.map((entry, position) => (position === index ? { ...entry, include: event.target.checked } : entry)))}
                      className="h-3.5 w-3.5 accent-[#a67e56]"
                    />
                    <input
                      value={draft.title}
                      aria-label="Deliverable title"
                      placeholder="Deliverable title"
                      onChange={(event) => setDeliverableDrafts((current) => current.map((entry, position) => (position === index ? { ...entry, title: event.target.value } : entry)))}
                      className={tinyInputCls}
                    />
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] text-ink-soft">
                    <input
                      type="date"
                      value={draft.due}
                      aria-label="Due date"
                      onChange={(event) => setDeliverableDrafts((current) => current.map((entry, position) => (position === index ? { ...entry, due: event.target.value } : entry)))}
                      className="rounded border border-trim/30 bg-paper px-1 py-0.5 text-[11px]"
                    />
                    <label className="flex items-center gap-1">
                      weight
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={draft.weight}
                        aria-label="Grading weight percent"
                        onChange={(event) => setDeliverableDrafts((current) => current.map((entry, position) => (position === index ? { ...entry, weight: Number(event.target.value) || 0 } : entry)))}
                        className="w-12 rounded border border-trim/30 bg-paper px-1 py-0.5 text-center text-[11px]"
                      />
                      %
                    </label>
                    <label className="flex items-center gap-1">
                      hours
                      <input
                        type="number"
                        min={0.5}
                        step={0.5}
                        value={draft.estHours}
                        aria-label="Estimated hours"
                        onChange={(event) => setDeliverableDrafts((current) => current.map((entry, position) => (position === index ? { ...entry, estHours: Number(event.target.value) || 1 } : entry)))}
                        className="w-12 rounded border border-trim/30 bg-paper px-1 py-0.5 text-center text-[11px]"
                      />
                    </label>
                    <span className="rounded-full bg-paper-deep px-1.5 py-0.5">{draft.category}</span>
                  </div>
                </li>
              ))}
              {deliverableDrafts.length === 0 ? <li className="text-[11px] italic text-ink-soft">No dated deliverables found — add them by hand.</li> : null}
            </ul>
          </section>

          {error ? <InlineError>{error}</InlineError> : null}
          <p className="text-[10px] text-ink-soft">
            Prerequisites are linked after saving: open the course tree, pick a topic, and add the topics it depends on.
          </p>
        </>
      )}
    </FormDialog>
  );
}
