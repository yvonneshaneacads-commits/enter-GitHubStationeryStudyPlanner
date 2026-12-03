"use client";

import { useState } from "react";
import { CheckCircle2, Flag, Plus, Pencil, Target, Trophy } from "lucide-react";
import { cn } from "@/lib/utils";
import { usePlanner } from "@/lib/planner/store";
import { formatShort, todayIso } from "@/lib/planner/date";
import { makeId } from "@/lib/planner/storage";
import type { Goal, Pastel } from "@/lib/planner/types";
import { Spread } from "./planner-app";
import { ACCENTS, EmptyNote, Page, ProgressBar, SectionTitle, StickerArt } from "./ui";
import { Field, FormDialog, inputCls, primaryBtn, softBtn, dangerBtn } from "./form";

export function GoalsSpread() {
  const { data, update } = usePlanner();
  const [dialog, setDialog] = useState<{ open: boolean; goal?: Goal }>({ open: false });
  if (!data) return null;

  const active = data.goals.filter((goal) => !goal.done);
  const complete = data.goals.filter((goal) => goal.done);
  const totalProgress = data.goals.length
    ? Math.round(
        (data.goals.reduce((total, goal) => total + Math.min(1, goal.progress / Math.max(1, goal.target)), 0) / data.goals.length) * 100,
      )
    : 0;

  const bump = (goal: Goal, delta: number) => {
    update((draft) => ({
      ...draft,
      goals: draft.goals.map((entry) =>
        entry.id === goal.id
          ? { ...entry, progress: Math.max(0, Math.min(entry.target, entry.progress + delta)), done: entry.progress + delta >= entry.target }
          : entry,
      ),
    }));
  };

  const toggleDone = (goal: Goal) => {
    update((draft) => ({
      ...draft,
      goals: draft.goals.map((entry) =>
        entry.id === goal.id ? { ...entry, done: !entry.done, progress: entry.done ? entry.progress : entry.target } : entry,
      ),
    }));
  };

  return (
    <>
      <Spread
        left={
          <Page paper="grid" decor="left" className="min-h-[700px] p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-trim-deep">Goal board</p>
                <h2 className="font-display text-[24px] leading-tight text-ink">What this season is for</h2>
                <p className="mt-0.5 font-hand text-lg text-ink-soft">small steps, visible progress</p>
              </div>
              <button type="button" className={primaryBtn} onClick={() => setDialog({ open: true })}>
                <Plus className="h-3.5 w-3.5" aria-hidden /> Goal
              </button>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-1.5 text-center">
              <div className="rounded-xl border border-trim/35 bg-paper/80 p-2">
                <p className="text-[9px] font-bold uppercase tracking-wide text-ink-soft">Active</p>
                <p className="font-display text-lg text-ink">{active.length}</p>
              </div>
              <div className="rounded-xl border border-trim/35 bg-paper/80 p-2">
                <p className="text-[9px] font-bold uppercase tracking-wide text-ink-soft">Finished</p>
                <p className="font-display text-lg text-ink">{complete.length}</p>
              </div>
              <div className="rounded-xl border border-trim/35 bg-paper/80 p-2">
                <p className="text-[9px] font-bold uppercase tracking-wide text-ink-soft">Overall</p>
                <p className="font-display text-lg text-ink">{totalProgress}%</p>
              </div>
            </div>

            <div className="mt-3">
              <SectionTitle icon={Target}>In progress</SectionTitle>
              <ul className="mt-1.5 space-y-2">
                {active.map((goal) => (
                  <GoalCard key={goal.id} goal={goal} onBump={bump} onDone={toggleDone} onEdit={() => setDialog({ open: true, goal })} />
                ))}
                {active.length === 0 ? (
                  <li>
                    <EmptyNote>No active goals. Add one so the month has a direction.</EmptyNote>
                  </li>
                ) : null}
              </ul>
            </div>

            <div className="mt-auto pt-4">
              <StickerArt kind="clover" className="h-10 w-10 opacity-80" />
              <p className="mt-1 text-[10px] leading-relaxed text-ink-soft">
                Goals feed the monthly goal tracker. Hit the target count and the goal moves to Finished automatically.
              </p>
            </div>
          </Page>
        }
        right={
          <Page paper="dot" decor="right" className="min-h-[700px] p-4 sm:p-5">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-trim-deep">Finished</p>
              <h2 className="font-display text-[24px] leading-tight text-ink">Proof you did the thing</h2>
              <p className="mt-0.5 font-hand text-lg text-ink-soft">keep the receipts</p>
            </div>

            <ul className="mt-3 space-y-2">
              {complete.map((goal) => (
                <li key={goal.id} className="rounded-xl border border-trim/30 bg-paper/75 p-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-[12px] font-semibold text-ink line-through decoration-trim/70">{goal.title}</p>
                      <p className="text-[10px] text-ink-soft">{goal.progress}/{goal.target} steps{goal.due ? ` · due ${formatShort(goal.due)}` : ""}</p>
                    </div>
                    <div className="flex items-center gap-1">
                      <CheckCircle2 className="h-4 w-4 text-[#7aa34a]" aria-hidden />
                      <button type="button" aria-label={`Reopen ${goal.title}`} className="rounded p-1 text-ink-soft hover:bg-butter/40" onClick={() => toggleDone(goal)}>
                        <Target className="h-3.5 w-3.5" />
                      </button>
                      <button type="button" aria-label={`Edit ${goal.title}`} className="rounded p-1 text-ink-soft hover:bg-butter/40" onClick={() => setDialog({ open: true, goal })}>
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </li>
              ))}
              {complete.length === 0 ? (
                <li>
                  <EmptyNote>Finished goals collect here as a little trophy shelf.</EmptyNote>
                </li>
              ) : null}
            </ul>

            <div className="mt-6 rounded-2xl border border-trim/35 bg-paper/80 p-3">
              <SectionTitle icon={Trophy}>Goal ritual</SectionTitle>
              <ul className="mt-1.5 space-y-1 text-[10px] leading-relaxed text-ink-soft">
                <li>• Keep the target small enough to move this week.</li>
                <li>• One bump per finished step, not per intention.</li>
                <li>• Reopen a goal if the work is not actually done.</li>
                <li>• Due dates appear on the monthly page via this board.</li>
              </ul>
            </div>
            <StickerArt kind="flower" className="ml-auto mt-auto h-12 w-12 opacity-80" />
          </Page>
        }
      />

      {dialog.open ? (
        <GoalDialog
          key={dialog.goal?.id ?? "new-goal"}
          open={dialog.open}
          goal={dialog.goal}
          onOpenChange={(open) => setDialog({ open, goal: open ? dialog.goal : undefined })}
        />
      ) : null}
    </>
  );
}

function GoalCard({
  goal,
  onBump,
  onDone,
  onEdit,
}: {
  goal: Goal;
  onBump: (goal: Goal, delta: number) => void;
  onDone: (goal: Goal) => void;
  onEdit: () => void;
}) {
  const accent = ACCENTS[goal.accent] ?? ACCENTS.matcha;
  const percent = Math.min(100, Math.round((goal.progress / Math.max(1, goal.target)) * 100));
  return (
    <li className="rounded-xl border border-trim/35 bg-paper/85 p-2.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-[12px] font-semibold text-ink">{goal.title}</p>
          {goal.note ? <p className="mt-0.5 text-[10px] leading-snug text-ink-soft">{goal.note}</p> : null}
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          <button type="button" aria-label={`Mark ${goal.title} finished`} onClick={() => onDone(goal)} className="rounded p-1 text-ink-soft hover:bg-matcha/40">
            <Flag className="h-3.5 w-3.5" />
          </button>
          <button type="button" aria-label={`Edit ${goal.title}`} onClick={onEdit} className="rounded p-1 text-ink-soft hover:bg-butter/50">
            <Pencil className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
      <div className="mt-1.5 flex items-center gap-2">
        <ProgressBar value={percent} accent={goal.accent} className="flex-1" />
        <span className="text-[10px] font-semibold text-ink-soft">{percent}%</span>
      </div>
      <div className="mt-1.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <button type="button" aria-label="Decrease progress" onClick={() => onBump(goal, -1)} className="h-5 w-5 rounded-full border border-trim/40 text-[11px] leading-none text-ink-soft hover:bg-butter/40">−</button>
          <span className="text-[10px] font-semibold text-ink">{goal.progress}/{goal.target}</span>
          <button type="button" aria-label="Increase progress" onClick={() => onBump(goal, 1)} className="h-5 w-5 rounded-full border border-trim/40 text-[11px] leading-none text-ink-soft hover:bg-butter/40">+</button>
        </div>
        <div className="flex items-center gap-1.5">
          {goal.due ? (
            <span className={cn("rounded-full px-1.5 py-0.5 text-[9px] font-semibold", accent.chip)}>due {formatShort(goal.due)}</span>
          ) : null}
        </div>
      </div>
    </li>
  );
}

function GoalDialog({
  open,
  goal,
  onOpenChange,
}: {
  open: boolean;
  goal?: Goal;
  onOpenChange: (open: boolean) => void;
}) {
  const { update } = usePlanner();
  const [title, setTitle] = useState(goal?.title ?? "");
  const [note, setNote] = useState(goal?.note ?? "");
  const [target, setTarget] = useState(goal?.target ?? 5);
  const [progress, setProgress] = useState(goal?.progress ?? 0);
  const [accent, setAccent] = useState<Pastel>(goal?.accent ?? "butter");
  const [due, setDue] = useState(goal?.due ?? "");
  const [done, setDone] = useState(goal?.done ?? false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const minDate = todayIso();

  const save = () => {
    if (!title.trim()) return;
    const payload = {
      title: title.trim(),
      note: note.trim() || undefined,
      target: Math.max(1, target),
      progress: Math.max(0, Math.min(Math.max(1, target), progress)),
      accent,
      due: due || undefined,
      done,
    };
    if (goal) {
      update((draft) => ({ ...draft, goals: draft.goals.map((entry) => (entry.id === goal.id ? { ...entry, ...payload } : entry)) }));
    } else {
      update((draft) => ({ ...draft, goals: [...draft.goals, { id: makeId("goal"), ...payload }] }));
    }
    onOpenChange(false);
  };

  const remove = () => {
    if (!goal) return;
    update((draft) => ({ ...draft, goals: draft.goals.filter((entry) => entry.id !== goal.id) }));
    onOpenChange(false);
  };

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={goal ? "Edit goal" : "Add a goal"}
      description="Progress is step based, so you can see movement without pretending a big goal is done."
      footer={
        <>
          {goal ? (
            confirmDelete ? (
              <button type="button" className={dangerBtn} onClick={remove}>Delete goal</button>
            ) : (
              <button type="button" className={dangerBtn} onClick={() => setConfirmDelete(true)}>Delete</button>
            )
          ) : null}
          <button type="button" className={softBtn} onClick={() => onOpenChange(false)}>Cancel</button>
          <button type="button" className={primaryBtn} onClick={save} disabled={!title.trim()}>{goal ? "Save" : "Add goal"}</button>
        </>
      }
    >
      <Field label="Goal">
        <input className={inputCls} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Ship the portfolio refresh" />
      </Field>
      <Field label="Why / note">
        <textarea className={inputCls} rows={2} value={note} onChange={(event) => setNote(event.target.value)} placeholder="What does done look like?" />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Steps to finish">
          <input type="number" min={1} max={50} className={inputCls} value={target} onChange={(event) => setTarget(Number(event.target.value) || 1)} />
        </Field>
        <Field label="Steps done">
          <input type="number" min={0} max={target} className={inputCls} value={progress} onChange={(event) => setProgress(Number(event.target.value) || 0)} />
        </Field>
        <Field label="Accent">
          <select className={inputCls} value={accent} onChange={(event) => setAccent(event.target.value as Pastel)}>
            {(Object.keys(ACCENTS) as Pastel[]).map((option) => (
              <option key={option} value={option}>{ACCENTS[option].label}</option>
            ))}
          </select>
        </Field>
        <Field label="Target date (optional)">
          <input type="date" min={minDate} className={inputCls} value={due} onChange={(event) => setDue(event.target.value)} />
        </Field>
      </div>
      <label className="flex items-center gap-2 text-xs text-ink">
        <input type="checkbox" checked={done} className="h-3.5 w-3.5 accent-[#a67e56]" onChange={(event) => setDone(event.target.checked)} />
        Mark this goal as finished
      </label>
    </FormDialog>
  );
}
