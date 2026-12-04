"use client";

import { useEffect, useState } from "react";
import { BookOpen, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { TabId } from "@/lib/planner/types";
import type { SampleReference } from "@/lib/planner/storage";
import { PreviewPlannerProvider } from "@/lib/planner/store";
import { StaticCalendarProvider } from "@/lib/cloud/calendar-provider";
import { TABS } from "./tabs";
import { MonthlySpread } from "./monthly-spread";
import { WeeklySpread } from "./weekly-spread";
import { SyllabusSpread } from "./syllabus-spread";
import { HubSpread } from "./hub-spread";
import { GoalsSpread } from "./goals-spread";
import { StickersSpread } from "./stickers-spread";
import { softBtn } from "./form";

/**
 * Full-screen, read-only browse of the saved sample workspace. It reuses the
 * real spreads with an in-memory data provider, so every page can be explored
 * without touching the active planner, local storage or the cloud copy.
 */
export function SampleWorkspaceViewer({
  reference,
  onClose,
}: {
  reference: SampleReference;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<TabId>("monthly");

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      // Let an open day/quiz dialog close first.
      if (document.querySelector('[role="dialog"][data-state="open"]')) return;
      onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const saved = new Date(reference.savedAt).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-[#3b2c20]/45 p-2 backdrop-blur-[2px] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Sample workspace preview"
    >
      <div className="mx-auto max-w-[1480px] overflow-hidden rounded-[22px] border border-trim/40 bg-paper shadow-book">
        <div className="sticky top-0 z-10 border-b border-trim/30 bg-butter/95 px-3 py-2 backdrop-blur sm:px-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-paper/85 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-trim-deep">
              <BookOpen className="h-3 w-3" aria-hidden /> Sample workspace
            </span>
            <p className="min-w-0 flex-1 text-[11px] leading-snug text-ink-soft">
              Full demo saved {saved}. This is a preview — nothing you tap here changes or saves your own planner.
            </p>
            <button type="button" className={softBtn} onClick={onClose}>
              <X className="h-3.5 w-3.5" aria-hidden /> Close sample
            </button>
          </div>
          <div className="mt-2 flex flex-wrap gap-1">
            {TABS.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? "page" : undefined}
                  onClick={() => setTab(item.id)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition",
                    active
                      ? "border-trim/60 bg-paper text-ink shadow-sm"
                      : "border-trim/30 bg-paper/60 text-ink-soft hover:border-trim/50 hover:text-ink",
                  )}
                >
                  <Icon className={cn("h-3.5 w-3.5", active ? "text-trim-deep" : "text-ink-soft")} aria-hidden />
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="p-2 sm:p-4">
          <PreviewPlannerProvider data={reference.data}>
            <StaticCalendarProvider>
              {tab === "monthly" ? (
                <MonthlySpread onOpenGoals={() => setTab("goals")} />
              ) : tab === "weekly" ? (
                <WeeklySpread />
              ) : tab === "syllabus" ? (
                <SyllabusSpread />
              ) : tab === "hub" ? (
                <HubSpread />
              ) : tab === "goals" ? (
                <GoalsSpread />
              ) : (
                <StickersSpread />
              )}
            </StaticCalendarProvider>
          </PreviewPlannerProvider>
        </div>
      </div>
    </div>
  );
}
