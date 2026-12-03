"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ExternalLink,
  Link2,
  Loader2,
  RefreshCw,
  Unlink,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/cloud/auth";
import { useCalendar } from "@/lib/cloud/calendar-provider";
import {
  createGoogleEvent,
  deleteGoogleEvent,
  insertCalendarLink,
  loadCalendarLinks,
  removeCalendarLink,
  updateCalendarLink,
  updateGoogleEvent,
  type CalendarLinkRow,
  type GoogleEvent,
} from "@/lib/cloud/calendar-api";
import { buildPlannerPushItems, googleTimeZone } from "@/lib/cloud/calendar-utils";
import { usePlanner } from "@/lib/planner/store";
import { addDays, todayIso } from "@/lib/planner/date";
import { FormDialog, InlineError, inputCls, primaryBtn, softBtn } from "./form";

export function CalendarPanel() {
  const { user, signInWithGoogle, loading: authLoading } = useAuth();
  const { data } = usePlanner();
  const calendar = useCalendar();
  const [links, setLinks] = useState<CalendarLinkRow[]>([]);
  const [linksError, setLinksError] = useState<string | null>(null);
  const [pushDeadlines, setPushDeadlines] = useState(true);
  const [pushBlocks, setPushBlocks] = useState(true);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [running, setRunning] = useState(false);
  const [workingLink, setWorkingLink] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  const reloadLinks = useCallback(async () => {
    if (!user?.id) {
      setLinks([]);
      return;
    }
    const result = await loadCalendarLinks(user.id);
    setLinks(result.links);
    setLinksError(result.error ?? null);
  }, [user?.id]);

  useEffect(() => {
    void reloadLinks();
  }, [reloadLinks]);

  const allPushItems = useMemo(() => (data ? buildPlannerPushItems(data) : []), [data]);
  const pushItems = useMemo(
    () => allPushItems.filter((item) => (item.kind === "deadline" ? pushDeadlines : pushBlocks)),
    [allPushItems, pushDeadlines, pushBlocks],
  );
  const linkKeys = useMemo(() => new Set(links.map((link) => `${link.planner_kind}:${link.planner_id}`)), [links]);
  const newCount = pushItems.filter((item) => !linkKeys.has(`${item.kind}:${item.id}`)).length;
  const updateCount = pushItems.length - newCount;
  const selectedCalendar = calendar.calendars.find((item) => item.id === calendar.pushCalendarId);
  const timeZone = googleTimeZone(calendar.account?.timeZone, selectedCalendar);

  const runPush = useCallback(async () => {
    if (!user?.id || !calendar.pushCalendarId) return;
    setRunning(true);
    setLocalError(null);
    let created = 0;
    let updated = 0;
    let recovered = 0;
    let conflicts = 0;
    const failures: string[] = [];

    try {
      const dates = pushItems.flatMap((item) => [item.startDate ?? item.startDateTime?.slice(0, 10) ?? todayIso()]);
      const minDate = dates.sort()[0] ?? todayIso();
      const maxDate = dates.sort().at(-1) ?? addDays(todayIso(), 30);
      const remoteEvents = await calendar.refreshEvents(addDays(minDate, -1), addDays(maxDate, 1), true);
      const remoteMap = new Map<string, GoogleEvent>(
        remoteEvents.map((event) => [`${event.calendarId}:${event.id}`, event]),
      );
      const remoteByRef = new Map<string, GoogleEvent>(
        remoteEvents.filter((event) => event.plannerRef).map((event) => [event.plannerRef, event]),
      );
      const currentLinks = new Map(links.map((link) => [`${link.planner_kind}:${link.planner_id}`, link]));

      for (const item of pushItems) {
        const key = `${item.kind}:${item.id}`;
        const link = currentLinks.get(key);
        try {
          if (!link) {
            const existing = remoteByRef.get(key);
            if (existing) {
              const saved = await insertCalendarLink({
                user_id: user.id,
                planner_kind: item.kind,
                planner_id: item.id,
                calendar_id: existing.calendarId,
                google_event_id: existing.id,
                google_updated: existing.updated || null,
                title: item.title,
              });
              if (saved.error) failures.push(saved.error);
              recovered += 1;
              continue;
            }
          }
          if (link) {
            const remote = remoteMap.get(`${link.calendar_id}:${link.google_event_id}`);
            if (link.google_updated && remote?.updated && remote.updated !== link.google_updated) {
              conflicts += 1;
              continue;
            }
            const result = await updateGoogleEvent({
              calendarId: link.calendar_id,
              eventId: link.google_event_id,
              title: item.title,
              description: item.description,
              allDay: item.allDay,
              startDate: item.startDate,
              endDate: item.endDate,
              startDateTime: item.startDateTime,
              endDateTime: item.endDateTime,
              timeZone,
            });
            const patch = await updateCalendarLink(link.id, {
              google_updated: result.updated || null,
              title: item.title,
            });
            if (patch.error) failures.push(patch.error);
            updated += 1;
          } else {
            const result = await createGoogleEvent({
              calendarId: calendar.pushCalendarId,
              title: item.title,
              description: item.description,
              plannerRef: key,
              plannerKind: item.kind,
              allDay: item.allDay,
              startDate: item.startDate,
              endDate: item.endDate,
              startDateTime: item.startDateTime,
              endDateTime: item.endDateTime,
              timeZone,
            });
            const saved = await insertCalendarLink({
              user_id: user.id,
              planner_kind: item.kind,
              planner_id: item.id,
              calendar_id: calendar.pushCalendarId,
              google_event_id: result.id,
              google_updated: result.updated || null,
              title: item.title,
            });
            if (saved.error) failures.push(saved.error);
            created += 1;
          }
        } catch (caught) {
          failures.push(`${item.title}: ${caught instanceof Error ? caught.message : "Google request failed."}`);
        }
      }

      await reloadLinks();
      await calendar.refreshEvents(addDays(minDate, -1), addDays(maxDate, 1), true);

      const summary = `${created} created, ${updated} updated${recovered ? `, ${recovered} relinked` : ""}${conflicts ? `, ${conflicts} skipped after external edits` : ""}.`;
      if (failures.length > 0) {
        setLocalError(`${summary} ${failures.length} failed: ${failures[0]}`);
        toast.warning("Calendar sync finished with some failures.");
      } else {
        toast.success(`Google Calendar sync: ${summary}`);
      }
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "Google Calendar sync failed.";
      setLocalError(message);
      toast.error(message);
    } finally {
      setRunning(false);
      setConfirmOpen(false);
    }
  }, [user?.id, calendar, pushItems, links, reloadLinks, timeZone]);

  const removeFromGoogle = useCallback(
    async (link: CalendarLinkRow) => {
      const label = link.title || "this planner event";
      if (!window.confirm(`Remove “${label}” from Google Calendar? This deletes the Google event.`)) return;
      setWorkingLink(link.id);
      setLocalError(null);
      try {
        try {
          await deleteGoogleEvent(link.calendar_id, link.google_event_id);
        } catch (caught) {
          const message = caught instanceof Error ? caught.message : "";
          if (!/404|410|not found/i.test(message)) throw caught;
        }
        const result = await removeCalendarLink(link.id);
        if (result.error) throw new Error(result.error);
        await reloadLinks();
        toast.success("Removed the planner event from Google Calendar.");
      } catch (caught) {
        const message = caught instanceof Error ? caught.message : "Could not remove the Google event.";
        setLocalError(message);
        toast.error(message);
      } finally {
        setWorkingLink(null);
      }
    },
    [reloadLinks],
  );

  if (!user) {
    return (
      <div className="rounded-2xl border border-dashed border-trim/50 bg-paper-deep/40 p-5 text-center">
        <CalendarDays className="mx-auto h-7 w-7 text-trim-deep" aria-hidden />
        <p className="mt-2 font-display text-base text-ink">Sign in to connect Google Calendar</p>
        <p className="mt-1 text-[11px] leading-relaxed text-ink-soft">
          Google Calendar access is tied to your planner account. Sign in with Google, then refresh to load your calendars.
        </p>
        <button type="button" className={primaryBtn + " mt-3"} onClick={() => void signInWithGoogle()} disabled={authLoading}>
          Continue with Google
        </button>
      </div>
    );
  }

  if (calendar.status === "loading") {
    return (
      <div className="grid min-h-[200px] place-items-center text-center">
        <div>
          <Loader2 className="mx-auto h-6 w-6 animate-spin text-trim-deep" aria-hidden />
          <p className="mt-2 text-[11px] text-ink-soft">Loading your Google calendars…</p>
        </div>
      </div>
    );
  }

  if (calendar.status === "forbidden") {
    return (
      <div className="space-y-2 rounded-2xl border border-[#e4c878] bg-butter/35 p-4">
        <p className="flex items-center gap-1.5 text-xs font-bold text-[#6b5218]">
          <AlertTriangle className="h-4 w-4" aria-hidden /> Calendar belongs to the planner owner
        </p>
        <p className="text-[11px] leading-relaxed text-[#6b5218]">
          Google Calendar is limited to the owner account of this planner, so another Google account cannot read or change this
          calendar. Sign in with the owner account to use calendar sync.
        </p>
      </div>
    );
  }

  if (calendar.status === "error" || (!calendar.account && calendar.error)) {
    return (
      <div className="space-y-2">
        <InlineError>{calendar.error ?? "Google Calendar could not be loaded."}</InlineError>
        <button type="button" className={softBtn} onClick={() => void calendar.refreshStatus()}>
          <RefreshCw className="h-3.5 w-3.5" aria-hidden /> Try again
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="rounded-2xl border border-trim/35 bg-paper-deep/45 p-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-trim-deep">Connected Google account</p>
            <p className="font-display text-base text-ink">{calendar.account?.email || "Google Calendar"}</p>
            <p className="text-[10px] text-ink-soft">
              {calendar.account?.timeZone || "Time zone unknown"}
              {calendar.account?.email && user.email && calendar.account.email !== user.email ? ` · signed in as ${user.email}` : ""}
            </p>
          </div>
          <div className="flex gap-1.5">
            <a
              href="https://calendar.google.com"
              target="_blank"
              rel="noopener noreferrer"
              className={softBtn}
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden /> Open Google
            </a>
            <button type="button" className={softBtn} onClick={() => void calendar.refreshStatus()} disabled={calendar.loadingEvents}>
              <RefreshCw className={cn("h-3.5 w-3.5", calendar.loadingEvents && "animate-spin")} aria-hidden /> Reload
            </button>
          </div>
        </div>
        {calendar.error ? <p className="mt-2 text-[10px] text-[#7c3330]">{calendar.error}</p> : null}
      </div>

      <div className="rounded-2xl border border-trim/35 bg-paper/80 p-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-ink-soft">Calendars shown here</p>
          <span className="text-[10px] text-ink-soft">{calendar.selectedIds.length}/5 selected</span>
        </div>
        <ul className="mt-1.5 space-y-1">
          {calendar.calendars.map((source, index) => {
            const checked = calendar.selectedIds.includes(source.id);
            return (
              <li key={source.id} className="flex items-center gap-2 rounded-lg border border-trim/25 bg-paper px-2 py-1.5">
                <input
                  type="checkbox"
                  className="h-3.5 w-3.5 accent-[#a67e56]"
                  checked={checked}
                  disabled={!checked && calendar.selectedIds.length >= 5}
                  onChange={(event) =>
                    calendar.setSelectedIds(
                      event.target.checked
                        ? [...calendar.selectedIds, source.id]
                        : calendar.selectedIds.filter((id) => id !== source.id),
                    )
                  }
                  aria-label={`Show ${source.name}`}
                />
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/70"
                  style={{ backgroundColor: source.color || ["#C7DEF2", "#CFE0B8", "#F7E3A1", "#F6C7C4", "#DCD3F0"][index % 5] }}
                  aria-hidden
                />
                <span className="min-w-0 flex-1 truncate text-[11px] font-medium text-ink">{source.name}</span>
                <span className="shrink-0 text-[9px] uppercase tracking-wide text-ink-soft">
                  {source.writable ? source.accessRole || "write" : "read-only"}
                </span>
              </li>
            );
          })}
          {calendar.calendars.length === 0 ? <li className="text-[11px] italic text-ink-soft">No calendars returned.</li> : null}
        </ul>
        <p className="mt-1.5 text-[10px] leading-relaxed text-ink-soft">
          Events from the selected calendars appear in the monthly and weekly spreads. The connected Google account has{" "}
          {calendar.calendars.length} calendar{calendar.calendars.length === 1 ? "" : "s"}.
        </p>
      </div>

      <div className="rounded-2xl border border-trim/35 bg-paper/80 p-3">
        <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-ink-soft">Two-way sync</p>
        <p className="mt-1 text-[10px] leading-relaxed text-ink-soft">
          Pull Google events into the planner, and send upcoming deadlines plus manual study blocks back to Google. Auto-scheduled
          blocks and past blocks are not pushed, so the plan can keep reflowing. Google is never emailed about these changes.
        </p>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          <label className="block text-[10px] font-semibold uppercase tracking-wide text-ink-soft">
            Write new events to
            <select
              className={inputCls + " mt-1 !py-1.5 text-xs"}
              value={calendar.pushCalendarId}
              onChange={(event) => calendar.setPushCalendarId(event.target.value)}
            >
              <option value="">Choose a writable calendar…</option>
              {calendar.calendars.filter((source) => source.writable).map((source) => (
                <option key={source.id} value={source.id}>{source.name}</option>
              ))}
            </select>
          </label>
          <div className="flex flex-col justify-center gap-1">
            <label className="flex items-center gap-2 text-[11px] text-ink">
              <input type="checkbox" className="h-3.5 w-3.5 accent-[#a67e56]" checked={pushDeadlines} onChange={(event) => setPushDeadlines(event.target.checked)} />
              Upcoming deadlines ({allPushItems.filter((item) => item.kind === "deadline").length})
            </label>
            <label className="flex items-center gap-2 text-[11px] text-ink">
              <input type="checkbox" className="h-3.5 w-3.5 accent-[#a67e56]" checked={pushBlocks} onChange={(event) => setPushBlocks(event.target.checked)} />
              Upcoming manual blocks ({allPushItems.filter((item) => item.kind === "block").length})
            </label>
          </div>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button
            type="button"
            className={primaryBtn}
            disabled={!calendar.pushCalendarId || pushItems.length === 0 || running}
            onClick={() => setConfirmOpen(true)}
          >
            {running ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <Link2 className="h-3.5 w-3.5" aria-hidden />}
            Sync to Google
          </button>
          <span className="text-[10px] text-ink-soft">
            {newCount} new · {updateCount} linked
            {calendar.lastFetchedAt ? ` · checked ${new Date(calendar.lastFetchedAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}` : ""}
          </span>
        </div>
        {calendar.eventErrors.length > 0 ? (
          <p className="mt-1 text-[10px] text-[#7c3330]">{calendar.eventErrors[0].message}</p>
        ) : null}
        {localError ? <InlineError>{localError}</InlineError> : null}
      </div>

      <div className="rounded-2xl border border-trim/35 bg-paper/80 p-3">
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-ink-soft">Planner events in Google</p>
          <span className="text-[10px] text-ink-soft">{links.length} linked</span>
        </div>
        {linksError ? <p className="mt-1 text-[10px] text-[#7c3330]">{linksError}</p> : null}
        <ul className="mt-1.5 space-y-1">
          {links.map((link) => {
            const title =
              link.title ??
              (link.planner_kind === "deadline"
                ? data?.deliverables.find((item) => item.id === link.planner_id)?.title
                : data?.blocks.find((item) => item.id === link.planner_id)?.title) ??
              "Planner item";
            const orphan =
              link.planner_kind === "deadline"
                ? !data?.deliverables.some((item) => item.id === link.planner_id)
                : !data?.blocks.some((item) => item.id === link.planner_id);
            return (
              <li key={link.id} className="flex items-center gap-2 rounded-lg border border-trim/25 bg-paper px-2 py-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#7aa34a]" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11px] font-medium text-ink">{title}</p>
                  <p className="text-[9px] text-ink-soft">
                    {link.planner_kind === "deadline" ? "All-day deadline" : "Study block"}
                    {orphan ? " · planner item removed" : ""}
                  </p>
                </div>
                <button
                  type="button"
                  className="rounded p-1.5 text-ink-soft hover:bg-strawberry/40"
                  aria-label={`Remove ${title} from Google Calendar`}
                  disabled={workingLink === link.id}
                  onClick={() => void removeFromGoogle(link)}
                >
                  {workingLink === link.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Unlink className="h-3.5 w-3.5" />}
                </button>
              </li>
            );
          })}
          {links.length === 0 ? (
            <li className="text-[11px] italic text-ink-soft">Nothing has been sent to Google yet. Linked events appear here with a remove button.</li>
          ) : null}
        </ul>
      </div>

      <div className="rounded-xl border border-trim/30 bg-butter/25 p-2.5 text-[10px] leading-relaxed text-ink-soft">
        <p className="font-semibold text-ink">Two Google accounts</p>
        <p>
          This project has one connected Google Calendar account. A second Google account needs a second workspace Google Calendar
          connection; until then, only this account&apos;s calendars can be read or written. Changes here rewrite the real Google
          events, so review the confirmation before syncing.
        </p>
      </div>

      <p className="text-[9px] text-ink-soft/80">
        Synced planner blocks are created as private events with a planner marker. Deleting the planner block does not silently
        delete the Google event; use the remove button above.
      </p>

      {confirmOpen ? (
        <FormDialog
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          title="Write to Google Calendar?"
          description="This changes your real Google Calendar. Google will not email attendees, and new events are private."
          footer={
            <>
              <button type="button" className={softBtn} onClick={() => setConfirmOpen(false)} disabled={running}>Cancel</button>
              <button type="button" className={primaryBtn} onClick={() => void runPush()} disabled={running}>
                {running ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : null}
                Send {newCount} new · update {updateCount}
              </button>
            </>
          }
        >
          <ul className="space-y-1 rounded-xl border border-trim/30 bg-paper-deep/40 p-3 text-[11px] text-ink">
            <li>Target calendar: <span className="font-semibold">{selectedCalendar?.name ?? "Not selected"}</span></li>
            <li>New events: <span className="font-semibold">{newCount}</span></li>
            <li>Existing linked events updated: <span className="font-semibold">{updateCount}</span></li>
            <li>Time zone: {timeZone}</li>
          </ul>
          <p className="text-[10px] leading-relaxed text-ink-soft">
            Up to 60 planner items are processed per sync. If an event was edited in Google since the last sync, it is skipped instead
            of overwritten. Nothing is deleted automatically.
          </p>
        </FormDialog>
      ) : null}
    </div>
  );
}
