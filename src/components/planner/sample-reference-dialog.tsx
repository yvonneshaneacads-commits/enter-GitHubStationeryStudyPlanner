"use client";

import { BookOpen, Download, ExternalLink, StickyNote, Target } from "lucide-react";
import { cn } from "@/lib/utils";
import { downloadJson, type SampleReference } from "@/lib/planner/storage";
import { formatShort, monthLabel } from "@/lib/planner/date";
import { displayHost, normaliseUrl } from "@/lib/planner/links";
import { ACCENTS, SectionTitle } from "./ui";
import { FormDialog, primaryBtn, softBtn } from "./form";

export function SampleReferenceDialog({
  open,
  onOpenChange,
  reference,
  onViewFull,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  reference: SampleReference;
  onViewFull: () => void;
}) {
  const sample = reference.data;
  const courses = new Map(sample.courses.map((course) => [course.id, course]));
  const groups = new Map(sample.groups.map((group) => [group.id, group.name]));
  const statuses = new Map(sample.statuses.map((status) => [status.id, status.name]));
  const deadlines = [...sample.deliverables].sort((a, b) => a.due.localeCompare(b.due));
  const notes = [
    ...Object.entries(sample.months)
      .filter(([, month]) => month.memo?.trim())
      .map(([key, month]) => ({ key: monthLabel(key), text: month.memo })),
    ...Object.entries(sample.weeks)
      .filter(([, week]) => week.notes?.trim())
      .map(([key, week]) => ({ key: `Week ${key.split("-W")[1] ?? key}`, text: week.notes })),
  ].slice(0, 5);
  const stickerCount = Object.values(sample.pages).reduce((total, page) => total + page.stickers.length, 0);
  const photoCount = Object.values(sample.pages).reduce((total, page) => total + page.photos.length, 0);

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Sample workspace reference"
      description={`Saved ${new Date(reference.savedAt).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })}. Viewing it does not change your current planner.`}
      wide
      footer={
        <>
          <button type="button" className={softBtn} onClick={() => downloadJson(sample)}>
            <Download className="h-3.5 w-3.5" aria-hidden /> Export sample JSON
          </button>
          <button type="button" className={softBtn} onClick={() => onOpenChange(false)}>Close reference</button>
          <button type="button" className={primaryBtn} onClick={onViewFull}>
            <BookOpen className="h-3.5 w-3.5" aria-hidden /> View full workspace
          </button>
        </>
      }
    >
      <div className="rounded-xl border border-butter bg-butter/30 p-2.5 text-[10px] leading-relaxed text-ink-soft">
        <p className="font-semibold text-ink">Kept on this device</p>
        <p>
          The complete demo workspace is stored separately from your new planner. Use{" "}
          <span className="font-semibold text-ink">View full workspace</span> to browse every spread, or export the JSON for an extra
          copy. Neither one touches your active planner.
        </p>
      </div>

      <section>
        <SectionTitle icon={BookOpen}>Demo courses</SectionTitle>
        <ul className="mt-1.5 grid gap-1.5 sm:grid-cols-2">
          {sample.courses.map((course) => {
            const topicCount = sample.topics.filter((topic) => topic.courseId === course.id).length;
            return (
              <li key={course.id} className="rounded-xl border border-trim/30 bg-paper/80 p-2">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold text-ink">
                  <span className={cn("h-2 w-2 rounded-full", ACCENTS[course.accent].strip)} aria-hidden />
                  {course.name}
                </p>
                <p className="text-[10px] text-ink-soft">
                  {[course.code, course.term, `${topicCount} topics`].filter(Boolean).join(" · ")}
                </p>
              </li>
            );
          })}
        </ul>
      </section>

      {deadlines.length > 0 ? (
        <section>
          <SectionTitle icon={Target}>Deadlines</SectionTitle>
          <ul className="mt-1.5 space-y-1">
            {deadlines.slice(0, 8).map((item) => {
              const course = courses.get(item.courseId);
              return (
                <li key={item.id} className="flex items-center justify-between gap-2 rounded-lg border border-trim/25 bg-paper/70 px-2 py-1.5">
                  <span className="min-w-0">
                    <span className="block truncate text-[11px] font-semibold text-ink">{item.title}</span>
                    <span className="text-[9px] text-ink-soft">
                      {[course?.code, item.category].filter(Boolean).join(" · ") || "Course work"}
                    </span>
                  </span>
                  <span className="shrink-0 text-right text-[9px] text-ink-soft">
                    <span className="block font-semibold text-ink">{formatShort(item.due)}</span>
                    {item.weight}% · {item.estHours}h
                  </span>
                </li>
              );
            })}
            {deadlines.length > 8 ? <li className="text-[10px] italic text-ink-soft">And {deadlines.length - 8} more in the saved copy.</li> : null}
          </ul>
        </section>
      ) : null}

      {sample.cards.length > 0 ? (
        <section>
          <SectionTitle>Resource cards</SectionTitle>
          <ul className="mt-1.5 space-y-1.5">
            {sample.cards.slice(0, 6).map((card) => (
              <li key={card.id} className="rounded-xl border border-trim/30 bg-paper/75 p-2">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <p className="text-[11px] font-semibold text-ink">{card.title}</p>
                  <span className="text-[9px] font-semibold uppercase tracking-wide text-trim-deep">
                    {[groups.get(card.groupId), statuses.get(card.statusId)].filter(Boolean).join(" · ")}
                  </span>
                </div>
                {card.description ? <p className="mt-0.5 text-[10px] text-ink-soft">{card.description}</p> : null}
                {card.links.length > 0 ? (
                  <div className="mt-1 flex flex-wrap gap-1">
                    {card.links.map((link) => {
                      const url = normaliseUrl(link.url);
                      return url ? (
                        <a
                          key={link.id}
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-full border border-trim/35 bg-paper px-1.5 py-0.5 text-[9px] font-medium text-ink-soft hover:border-trim/60 hover:text-ink"
                        >
                          {link.label || displayHost(url)}
                          <ExternalLink className="h-2.5 w-2.5" aria-hidden />
                        </a>
                      ) : null;
                    })}
                  </div>
                ) : null}
              </li>
            ))}
            {sample.cards.length > 6 ? <li className="text-[10px] italic text-ink-soft">And {sample.cards.length - 6} more cards in the saved copy.</li> : null}
          </ul>
        </section>
      ) : null}

      {sample.goals.length > 0 ? (
        <section>
          <SectionTitle icon={Target}>Goals</SectionTitle>
          <ul className="mt-1.5 space-y-1">
            {sample.goals.slice(0, 5).map((goal) => (
              <li key={goal.id} className="flex items-center justify-between gap-2 rounded-lg border border-trim/25 bg-paper/70 px-2 py-1">
                <span className="truncate text-[11px] text-ink">{goal.title}</span>
                <span className="shrink-0 text-[9px] text-ink-soft">
                  {goal.progress}/{goal.target}
                  {goal.due ? ` · ${formatShort(goal.due)}` : ""}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {notes.length > 0 ? (
        <section>
          <SectionTitle icon={StickyNote}>Saved notes</SectionTitle>
          <ul className="mt-1.5 space-y-1">
            {notes.map((note) => (
              <li key={`${note.key}-${note.text.slice(0, 12)}`} className="rounded-lg border border-trim/25 bg-paper/70 px-2 py-1.5">
                <p className="text-[9px] font-bold uppercase tracking-wide text-trim-deep">{note.key}</p>
                <p className="line-clamp-2 text-[10px] text-ink-soft">{note.text}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <p className="text-[10px] leading-relaxed text-ink-soft">
        The restorable copy also includes {stickerCount} sticker{stickerCount === 1 ? "" : "s"}, {photoCount} photo
        {photoCount === 1 ? "" : "s"}, {sample.blocks.length} manual block{sample.blocks.length === 1 ? "" : "s"} and all sample
        planner pages. Export the JSON to keep a copy outside this browser.
      </p>
    </FormDialog>
  );
}
