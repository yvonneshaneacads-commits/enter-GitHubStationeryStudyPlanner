"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { AlertTriangle, BookOpen, CalendarDays, Check, Cloud, CloudOff, Download, HardDriveDownload, KeyRound, LayoutGrid, Loader2, Settings2, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { PlannerProvider, usePlanner } from "@/lib/planner/store";
import { AuthProvider, useAuth } from "@/lib/cloud/auth";
import { CalendarProvider } from "@/lib/cloud/calendar-provider";
import { clearSampleReference, downloadJson, loadSampleReference, parseBackup, saveSampleReference, type SampleReference } from "@/lib/planner/storage";
import { seedData } from "@/lib/planner/seed";
import type { PaperStyle, PlannerData, TabId } from "@/lib/planner/types";
import { ACCENTS, PAPER_LABELS, PASTELS, Page, StickerArt } from "./ui";
import { Field, FormDialog, inputCls, primaryBtn, softBtn } from "./form";
import { TABS, tabFromHash } from "./tabs";
import { MonthlySpread } from "./monthly-spread";
import { WeeklySpread } from "./weekly-spread";
import { SyllabusSpread } from "./syllabus-spread";
import { HubSpread } from "./hub-spread";
import { GoalsSpread } from "./goals-spread";
import { StickersSpread } from "./stickers-spread";
import { formatLong } from "@/lib/planner/date";
import { OpeningSplash } from "./opening-splash";
import { CloudDialog, type CloudTab } from "./cloud-dialog";
import { SampleReferenceDialog } from "./sample-reference-dialog";
import { SampleWorkspaceViewer } from "./sample-workspace-viewer";

export function PlannerApp() {
  return (
    <AuthProvider>
      <PlannerProvider>
        <CalendarProvider>
          <Workspace />
        </CalendarProvider>
      </PlannerProvider>
    </AuthProvider>
  );
}

function Workspace() {
  const { data, ready, today, storageError, dismissStorageError } = usePlanner();
  const [tab, setTab] = useState<TabId>("monthly");

  useEffect(() => {
    setTab(tabFromHash(window.location.hash));
    const onHash = () => setTab(tabFromHash(window.location.hash));
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const changeTab = useCallback((next: TabId) => {
    setTab(next);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", `#${next}`);
    }
  }, []);

  return (
    <div className="mx-auto w-full max-w-[1480px] px-3 pb-28 pt-4 md:px-6 md:pb-10 md:pt-6">
      <OpeningSplash />
      <TopBar today={today} data={data} />

      {storageError ? (
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-[#e0a5a0] bg-strawberry/50 px-3 py-2 text-xs text-[#7c3330]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <p className="flex-1">{storageError}</p>
          <button type="button" onClick={dismissStorageError} aria-label="Dismiss storage warning" className="rounded-full p-1 hover:bg-white/40">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      {data?.settings.sample ? <SampleBanner /> : null}

      <div className="-mb-px mt-4 hidden flex-wrap items-end gap-1 px-1 md:flex">
        {TABS.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={active ? "page" : undefined}
              onClick={() => changeTab(item.id)}
              className={cn(
                "group relative inline-flex items-center gap-1.5 rounded-t-xl border border-b-0 px-3 py-2 text-xs font-semibold transition sm:px-4",
                active
                  ? "border-trim/50 bg-paper text-ink shadow-[0_-4px_10px_-6px_rgba(92,73,56,0.4)]"
                  : "border-transparent bg-trim/25 text-ink/70 hover:bg-trim/40 hover:text-ink",
              )}
            >
              <Icon className={cn("h-4 w-4", active ? "text-trim-deep" : "text-ink-soft")} aria-hidden />
              <span className="hidden sm:inline">{item.label}</span>
              <span className="sm:hidden">{item.short}</span>
            </button>
          );
        })}
      </div>

      <div className="book-frame rounded-[22px] p-2 md:rounded-[30px] md:p-3">
        <div className="overflow-hidden rounded-[15px] border border-trim/30 bg-paper shadow-page md:rounded-[22px]">
          {!ready || !data ? (
            <PlannerLoading />
          ) : tab === "monthly" ? (
            <MonthlySpread onOpenGoals={() => changeTab("goals")} />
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
        </div>
      </div>

      <p className="mx-auto mt-4 max-w-3xl text-center text-[11px] leading-relaxed text-ink-soft/90">
        The planner works offline in this browser. Sign in to sync it, unlock the encrypted password bank and connect Google
        Calendar; use Backup JSON in Settings before switching devices without an account.
      </p>

      <MobileTabs tab={tab} onChange={changeTab} />
    </div>
  );
}

function TopBar({ today, data }: { today: string; data: PlannerData | null }) {
  const { cloud, update: updateFromContext } = usePlanner();
  const { user, loading: authLoading } = useAuth();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [cloudOpen, setCloudOpen] = useState(false);
  const [cloudTab, setCloudTab] = useState<CloudTab>("account");

  const openCloud = (tab: CloudTab) => {
    setCloudTab(tab);
    setCloudOpen(true);
  };

  const statusLabel = !user
    ? "Sign in"
    : cloud.status === "saving"
      ? "Saving…"
      : cloud.status === "loading"
        ? "Syncing…"
        : cloud.status === "conflict"
          ? "Resolve sync"
          : cloud.status === "error"
            ? "Sync issue"
            : cloud.status === "synced"
              ? "Synced"
              : "Cloud";
  const dotClass = !user
    ? "bg-trim"
    : cloud.status === "conflict" || cloud.status === "error"
      ? "bg-[#cf5a52]"
      : cloud.status === "saving" || cloud.status === "loading"
        ? "bg-[#d9a931]"
        : cloud.status === "synced"
          ? "bg-[#7aa34a]"
          : "bg-trim";

  return (
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex items-start gap-3">
        <span className="grid h-12 w-12 place-items-center rounded-2xl border border-trim/40 bg-paper/80 shadow-sm">
          <StickerArt kind="pudding" className="h-10 w-10" />
        </span>
        <div>
          <h1 className="font-display text-2xl leading-none text-ink md:text-[30px]">Pudding Planner</h1>
          <p className="mt-1 text-[11px] font-medium text-ink-soft md:text-xs">
            Stationery planner · multi-link hub · smart syllabus engine
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="hidden rounded-full border border-trim/35 bg-paper/70 px-3 py-1.5 text-[11px] font-semibold text-ink-soft lg:inline-flex">
          {today ? formatLong(today) : "Opening…"}
        </span>
        <button
          type="button"
          onClick={() => openCloud("account")}
          className={cn(user ? softBtn : primaryBtn, "relative")}
          title={user ? "Account, sync and cloud status" : "Sign in with Google to sync"}
        >
          {authLoading || cloud.status === "saving" || cloud.status === "loading" ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
          ) : !user ? (
            <CloudOff className="h-3.5 w-3.5" aria-hidden />
          ) : (
            <Cloud className="h-3.5 w-3.5" aria-hidden />
          )}
          <span className={cn("hidden sm:inline", cloud.status === "conflict" && "text-[#7c3330]")}>{statusLabel}</span>
          <span className={cn("h-1.5 w-1.5 rounded-full", dotClass)} aria-hidden />
        </button>
        <button
          type="button"
          onClick={() => openCloud("vault")}
          className={softBtn + " !px-2.5"}
          aria-label="Password bank"
          title="Password bank"
        >
          <KeyRound className="h-3.5 w-3.5" aria-hidden />
        </button>
        <button
          type="button"
          onClick={() => openCloud("calendar")}
          className={softBtn + " !px-2.5"}
          aria-label="Google Calendar"
          title="Google Calendar"
        >
          <CalendarDays className="h-3.5 w-3.5" aria-hidden />
        </button>
        <button type="button" onClick={() => setSettingsOpen(true)} className={softBtn}>
          <Settings2 className="h-3.5 w-3.5" aria-hidden />
          <span className="hidden sm:inline">Settings</span>
        </button>
      </div>
      {data ? (
        <SettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} data={data} update={updateFromContext} />
      ) : null}
      <CloudDialog open={cloudOpen} onOpenChange={setCloudOpen} initialTab={cloudTab} />
    </header>
  );
}

function SettingsDialog({
  open,
  onOpenChange,
  data,
  update,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  data: PlannerData;
  update: (recipe: (draft: PlannerData) => PlannerData) => void;
}) {
  const [confirmFresh, setConfirmFresh] = useState(false);
  const [sampleRef, setSampleRef] = useState<SampleReference | null>(null);
  const [referenceOpen, setReferenceOpen] = useState(false);
  const [viewSample, setViewSample] = useState<SampleReference | null>(null);
  const { startFresh, startOwnWorkspace, replace } = usePlanner();
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setSampleRef(loadSampleReference());
    } else {
      setReferenceOpen(false);
    }
  }, [open]);

  const restore = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    const result = parseBackup(text);
    if (!result.ok || !result.data) {
      toast.error(result.error ?? "That backup could not be read.");
      return;
    }
    replace(result.data);
    toast.success("Backup restored. Your planner now shows the imported data.");
  };

  return (
    <>
      <FormDialog
        open={open}
        onOpenChange={onOpenChange}
        title="Planner settings"
      description="Paper, palette and the study hours the scheduler uses."
      footer={
        <>
          <button type="button" className={softBtn} onClick={() => onOpenChange(false)}>Close</button>
          <button type="button" className={primaryBtn} onClick={() => onOpenChange(false)}>Done</button>
        </>
      }
    >
      <Field label="Your name (shown in the margin)">
        <input
          className={inputCls}
          value={data.settings.displayName}
          onChange={(event) => update((draft) => ({ ...draft, settings: { ...draft.settings, displayName: event.target.value } }))}
        />
      </Field>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Default paper">
          <select
            className={inputCls}
            value={data.settings.paper}
            onChange={(event) => update((draft) => ({ ...draft, settings: { ...draft.settings, paper: event.target.value as PaperStyle } }))}
          >
            {(Object.keys(PAPER_LABELS) as PaperStyle[]).map((paper) => (
              <option key={paper} value={paper}>{PAPER_LABELS[paper]}</option>
            ))}
          </select>
        </Field>
        <Field label="Planner accent">
          <select
            className={inputCls}
            value={data.settings.accent}
            onChange={(event) => update((draft) => ({ ...draft, settings: { ...draft.settings, accent: event.target.value as PlannerData["settings"]["accent"] } }))}
          >
            {PASTELS.map((accent) => (
              <option key={accent} value={accent}>{ACCENTS[accent].label}</option>
            ))}
          </select>
        </Field>
      </div>

      <div>
        <p className="mb-1 text-[11px] font-bold uppercase tracking-[0.12em] text-ink-soft">Open study hours per day</p>
        <p className="mb-2 text-[10px] text-ink-soft">The auto-scheduler books study blocks into these hours. Manual blocks subtract from them.</p>
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
          {(Object.keys(data.settings.availability) as (keyof PlannerData["settings"]["availability"])[]).map((day) => (
            <label key={day} className="rounded-xl border border-trim/30 bg-paper-deep/40 p-1.5 text-center">
              <span className="block text-[10px] font-bold uppercase tracking-wide text-ink-soft">{day}</span>
              <input
                type="number"
                min={0}
                max={12}
                step={0.5}
                className="w-full rounded-md border border-trim/30 bg-paper px-1 py-1 text-center text-xs text-ink"
                value={data.settings.availability[day]}
                onChange={(event) => {
                  const value = Math.max(0, Math.min(12, Number(event.target.value) || 0));
                  update((draft) => ({
                    ...draft,
                    settings: { ...draft.settings, availability: { ...draft.settings.availability, [day]: value } },
                  }));
                }}
              />
            </label>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-trim/30 bg-paper-deep/40 p-3">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-ink">
          <Download className="h-3.5 w-3.5" aria-hidden /> Backup &amp; restore
        </p>
        <p className="mt-1 text-[11px] leading-relaxed text-ink-soft">
          Download every course, card, note, sticker and uploaded photo as one JSON file. Restoring replaces this planner on this
          device and, when signed in, the account copy.
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <button type="button" className={softBtn} onClick={() => downloadJson(data)}>
            <Download className="h-3.5 w-3.5" aria-hidden /> Download JSON
          </button>
          <button type="button" className={softBtn} onClick={() => fileRef.current?.click()}>
            <Upload className="h-3.5 w-3.5" aria-hidden /> Restore JSON
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="sr-only"
            aria-label="Restore a planner backup file"
            onChange={(event) => {
              void restore(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
        </div>
      </div>

      <div className="rounded-xl border border-trim/30 bg-paper-deep/40 p-3">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-ink">
          <HardDriveDownload className="h-3.5 w-3.5" aria-hidden /> Where your data lives
        </p>
        <p className="mt-1 text-[11px] leading-relaxed text-ink-soft">
          Without an account, everything stays in this browser. When signed in, the planner document and encrypted password
          ciphertext sync to Enter Cloud; uploaded photos are part of that document. The password bank passphrase never leaves this
          browser.
        </p>
      </div>

      <div className="rounded-xl border border-trim/30 bg-paper/70 p-3">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-ink">
          <Download className="h-3.5 w-3.5" aria-hidden /> Install as an app
        </p>
        <p className="mt-1 text-[11px] leading-relaxed text-ink-soft">
          On Android Chrome, open the browser menu and choose <span className="font-semibold text-ink">Install app</span> or{" "}
          <span className="font-semibold text-ink">Add to Home screen</span>. On Mac, use{" "}
          <span className="font-semibold text-ink">Safari → File → Add to Dock</span>, or Chrome&apos;s install icon in the address
          bar and choose <span className="font-semibold text-ink">Install page as app</span>.
        </p>
        <p className="mt-1 text-[10px] leading-relaxed text-ink-soft">
          Installing is available on the published HTTPS site, not the local preview. The installed app opens in its own window and
          keeps the guest planner available offline; cloud sync, the password bank and Google Calendar still need a connection.
        </p>
      </div>

      {sampleRef ? (
        <div className="rounded-xl border border-trim/30 bg-butter/25 p-3">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-ink">
            <BookOpen className="h-3.5 w-3.5" aria-hidden /> Sample workspace reference
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-ink-soft">
            Saved {new Date(sampleRef.savedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} on
            this device. Open the summary, or view the full sample to browse every spread. Neither changes your current planner.
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <button type="button" className={softBtn} onClick={() => setReferenceOpen(true)}>
              <BookOpen className="h-3.5 w-3.5" aria-hidden /> Open reference
            </button>
            <button
              type="button"
              className={softBtn}
              onClick={() => {
                setViewSample(sampleRef);
                onOpenChange(false);
              }}
            >
              <LayoutGrid className="h-3.5 w-3.5" aria-hidden /> View full sample
            </button>
            <button
              type="button"
              className={softBtn}
              onClick={() => {
                if (!window.confirm("Remove the saved sample reference from this browser?")) return;
                clearSampleReference();
                setSampleRef(null);
                toast.success("Sample reference removed.");
              }}
            >
              Remove
            </button>
          </div>
        </div>
      ) : !data.settings.sample ? (
        <div className="rounded-xl border border-trim/30 bg-paper-deep/40 p-3">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-ink">
            <BookOpen className="h-3.5 w-3.5" aria-hidden /> Sample workspace reference
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-ink-soft">
            No demo reference is saved. You can keep a copy now to revisit the example courses, cards and planner notes later.
          </p>
          <button
            type="button"
            className={softBtn + " mt-2"}
            onClick={() => {
              const saved = saveSampleReference(seedData());
              if (!saved.ok) {
                toast.error(saved.error ?? "Could not save the demo reference.");
                return;
              }
              setSampleRef(loadSampleReference());
              toast.success("Demo workspace saved as a reference.");
            }}
          >
            <BookOpen className="h-3.5 w-3.5" aria-hidden /> Save demo reference
          </button>
        </div>
      ) : null}

      <div className="rounded-xl border border-[#e0a5a0] bg-strawberry/25 p-3">
        <p className="text-xs font-semibold text-[#7c3330]">
          {data.settings.sample ? "Start my own workspace" : "Start a fresh workspace"}
        </p>
        <p className="mt-1 text-[11px] leading-relaxed text-ink-soft">
          {data.settings.sample
            ? "Keeps the demo as a reference in Settings, then opens an empty planner for your own courses, cards and notes."
            : "Removes every course, card, goal, note and sticker from this browser and keeps your groups and statuses. Export a backup first if you might want the sample back."}
        </p>
        {confirmFresh ? (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#b8544c] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#9d453e]"
              onClick={() => {
                const keepSample = data.settings.sample;
                if (keepSample) {
                  const result = startOwnWorkspace();
                  if (!result.ok) {
                    toast.error(result.error ?? "Could not keep the sample reference.");
                    return;
                  }
                } else {
                  startFresh();
                }
                setConfirmFresh(false);
                onOpenChange(false);
                toast.success(keepSample ? "Sample saved as a reference. Your new workspace is ready." : "Fresh workspace ready.");
              }}
            >
              <Check className="h-3.5 w-3.5" aria-hidden /> {data.settings.sample ? "Yes, keep sample & start" : "Yes, clear everything"}
            </button>
            <button type="button" className={softBtn} onClick={() => setConfirmFresh(false)}>Cancel</button>
          </div>
        ) : (
          <button type="button" className="mt-2 text-[11px] font-bold text-[#7c3330] underline decoration-dotted" onClick={() => setConfirmFresh(true)}>
            {data.settings.sample ? "Start my workspace…" : "Clear all planner data…"}
          </button>
        )}
      </div>
      </FormDialog>
      {sampleRef ? (
        <SampleReferenceDialog
          open={referenceOpen}
          onOpenChange={setReferenceOpen}
          reference={sampleRef}
          onViewFull={() => {
            setViewSample(sampleRef);
            setReferenceOpen(false);
            onOpenChange(false);
          }}
        />
      ) : null}
      {viewSample ? <SampleWorkspaceViewer reference={viewSample} onClose={() => setViewSample(null)} /> : null}
    </>
  );
}

function SampleBanner() {
  const { startOwnWorkspace } = usePlanner();
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-trim/40 bg-butter/45 px-3 py-2 text-[11px] text-ink">
        <span className="rounded-full bg-paper/80 px-2 py-0.5 font-bold uppercase tracking-wide text-trim-deep">Sample workspace</span>
        <p className="flex-1">
          Two demo courses, sample cards and a filled planner page are loaded so you can explore. They are not real data.
        </p>
        <button type="button" className="font-semibold underline decoration-dotted underline-offset-2" onClick={() => setOpen(true)}>
          Start my own workspace
        </button>
      </div>
      <FormDialog
        open={open}
        onOpenChange={setOpen}
        title="Start your own workspace"
        description="The demo is kept as a reference, then an empty workspace opens for your own courses and notes."
        footer={
          <>
            <button type="button" className={softBtn} onClick={() => setOpen(false)}>Keep the sample</button>
            <button
              type="button"
              className={primaryBtn}
              onClick={() => {
                const result = startOwnWorkspace();
                if (!result.ok) {
                  toast.error(result.error ?? "Could not keep the sample reference.");
                  return;
                }
                setOpen(false);
                toast.success("Sample saved as a reference in Settings. Your new workspace is ready.");
              }}
            >
              Start my workspace
            </button>
          </>
        }
      >
        <div className="rounded-xl border border-trim/30 bg-butter/30 p-3 text-xs leading-relaxed text-ink-soft">
          <p className="font-semibold text-ink">The sample will be saved, not deleted.</p>
          <p className="mt-1">
            A copy of the demo courses, cards, goals, notes and pages stays on this device as a reference. Your new workspace starts
            empty, and the reference can be opened from <span className="font-semibold">Settings → Sample workspace reference</span>.
          </p>
        </div>
      </FormDialog>
    </>
  );
}

function MobileTabs({ tab, onChange }: { tab: TabId; onChange: (tab: TabId) => void }) {
  return (
    <nav
      aria-label="Planner spreads"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-trim/40 bg-paper/95 px-1.5 pb-[max(env(safe-area-inset-bottom),0.4rem)] pt-1.5 shadow-[0_-10px_30px_-18px_rgba(92,73,56,0.6)] backdrop-blur md:hidden"
    >
      <ul className="grid grid-cols-6 gap-0.5">
        {TABS.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => onChange(item.id)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex w-full flex-col items-center gap-0.5 rounded-xl px-0.5 py-1.5 text-[10px] font-semibold transition",
                  active ? "bg-butter/60 text-ink" : "text-ink-soft hover:bg-paper-deep/70",
                )}
              >
                <Icon className={cn("h-5 w-5", active ? "text-trim-deep" : "text-ink-soft")} aria-hidden />
                {item.short}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function PlannerLoading() {
  return (
    <div className="grid min-h-[420px] place-items-center p-8 text-center">
      <div>
        <StickerArt kind="pudding" className="mx-auto h-16 w-16 animate-pulse" />
        <p className="mt-3 font-hand text-2xl text-ink">Opening your planner…</p>
        <p className="mt-1 text-xs text-ink-soft">Reading this browser&apos;s saved spreads.</p>
      </div>
    </div>
  );
}

export function Spread({
  left,
  right,
}: {
  left: ReactNode;
  right: ReactNode;
}) {
  return (
    <div className="relative grid lg:grid-cols-2">
      <div className="min-w-0 border-b border-trim/30 lg:border-b-0">{left}</div>
      <div className="min-w-0">{right}</div>
      <div className="pointer-events-none absolute inset-y-0 left-1/2 hidden w-10 -translate-x-1/2 book-spine lg:block" aria-hidden />
    </div>
  );
}
