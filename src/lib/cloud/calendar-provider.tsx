"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useAuth } from "./auth";
import {
  fetchCalendarStatus,
  fetchGoogleEvents,
  loadCalendarSettings,
  saveCalendarSettings,
  type GoogleAccount,
  type GoogleCalendarSource,
  type GoogleEvent,
} from "./calendar-api";
import { googleBoundary } from "./calendar-utils";

export type CalendarStatus = "signed_out" | "loading" | "ready" | "forbidden" | "error";

interface CalendarContextValue {
  status: CalendarStatus;
  error: string | null;
  account: GoogleAccount | null;
  calendars: GoogleCalendarSource[];
  selectedIds: string[];
  pushCalendarId: string;
  events: GoogleEvent[];
  eventErrors: { calendarId: string; message: string }[];
  loadingEvents: boolean;
  lastFetchedAt: number | null;
  refreshStatus: () => Promise<void>;
  refreshEvents: (startDate: string, endDate: string, force?: boolean) => Promise<GoogleEvent[]>;
  setSelectedIds: (ids: string[]) => void;
  setPushCalendarId: (id: string) => void;
  clearEvents: () => void;
}

const CalendarContext = createContext<CalendarContextValue | null>(null);

interface LoadedRange {
  start: number;
  end: number;
  selectedKey: string;
}

export function CalendarProvider({ children }: { children: ReactNode }) {
  const { user, profile, loading: authLoading } = useAuth();
  const [status, setStatus] = useState<CalendarStatus>("signed_out");
  const [error, setError] = useState<string | null>(null);
  const [account, setAccount] = useState<GoogleAccount | null>(null);
  const [calendars, setCalendars] = useState<GoogleCalendarSource[]>([]);
  const [selectedIds, setSelectedIdsState] = useState<string[]>([]);
  const [pushCalendarId, setPushCalendarIdState] = useState<string>("");
  const [events, setEvents] = useState<GoogleEvent[]>([]);
  const [eventErrors, setEventErrors] = useState<{ calendarId: string; message: string }[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [lastFetchedAt, setLastFetchedAt] = useState<number | null>(null);

  const selectedRef = useRef<string[]>([]);
  const loadedRangeRef = useRef<LoadedRange | null>(null);
  const fetchingRef = useRef(false);
  const userRef = useRef<string | null>(null);
  const accountUserRef = useRef<string | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    selectedRef.current = selectedIds;
  }, [selectedIds]);

  const reset = useCallback(() => {
    setStatus("signed_out");
    setError(null);
    setAccount(null);
    setCalendars([]);
    setSelectedIdsState([]);
    setPushCalendarIdState("");
    setEvents([]);
    setEventErrors([]);
    setLastFetchedAt(null);
    loadedRangeRef.current = null;
    selectedRef.current = [];
    accountUserRef.current = null;
  }, []);

  const applyStatus = useCallback(
    async (userId: string) => {
      setStatus("loading");
      setError(null);
      try {
        const [settingsResult, statusResult] = await Promise.all([loadCalendarSettings(userId), fetchCalendarStatus()]);
        if (!mountedRef.current || userRef.current !== userId) return;

        const available = statusResult.calendars;
        const writable = available.filter((calendar) => calendar.writable);
        const primary = available.find((calendar) => calendar.primary) ?? available[0];
        const saved = (settingsResult.settings?.selected_calendar_ids ?? []).filter((id) => available.some((calendar) => calendar.id === id));
        const initialSelected = saved.length > 0 ? saved.slice(0, 5) : primary ? [primary.id] : [];
        const savedPush = settingsResult.settings?.push_calendar_id;
        const initialPush =
          savedPush && available.some((calendar) => calendar.id === savedPush && calendar.writable)
            ? savedPush
            : (writable.find((calendar) => calendar.primary) ?? writable[0])?.id ?? "";

        setAccount(statusResult.account);
        setCalendars(available);
        setSelectedIdsState(initialSelected);
        selectedRef.current = initialSelected;
        setPushCalendarIdState(initialPush);
        setStatus("ready");
        loadedRangeRef.current = null;

        if (!settingsResult.settings || saved.length !== (settingsResult.settings.selected_calendar_ids ?? []).length || !savedPush) {
          await saveCalendarSettings(userId, {
            account_email: statusResult.account.email || null,
            selected_calendar_ids: initialSelected,
            push_calendar_id: initialPush || null,
          });
        }
        if (statusResult.calendars.length === 0) {
          setError("No Google calendars were returned for the connected account.");
        }
      } catch (caught) {
        if (!mountedRef.current || userRef.current !== userId) return;
        const message = caught instanceof Error ? caught.message : "Google Calendar could not be loaded.";
        if (/owner/i.test(message)) {
          setStatus("forbidden");
          setError("Only the planner owner account can use the connected Google Calendar.");
        } else {
          setStatus("error");
          setError(message);
        }
      }
    },
    [],
  );

  useEffect(() => {
    userRef.current = user?.id ?? null;
    if (user?.id && accountUserRef.current !== user.id) {
      accountUserRef.current = user.id;
      setAccount(null);
      setCalendars([]);
      setSelectedIdsState([]);
      setPushCalendarIdState("");
      setEvents([]);
      setEventErrors([]);
      setLastFetchedAt(null);
      setError(null);
      loadedRangeRef.current = null;
    }
    if (authLoading) {
      setStatus("loading");
      return;
    }
    if (!user) {
      reset();
      return;
    }
    if (profile === null) {
      setStatus("loading");
      return;
    }
    if (profile.role !== "owner") {
      setStatus("forbidden");
      setError("Only the planner owner account can use the connected Google Calendar.");
      return;
    }
    void applyStatus(user.id);
  }, [user?.id, profile?.role, authLoading, applyStatus, reset]);

  useEffect(() => {
    if (!user || profile !== null || authLoading) return;
    const timer = window.setTimeout(() => {
      if (!mountedRef.current) return;
      setStatus("error");
      setError("Your account profile is missing. Sign out and sign in again to finish setup.");
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [user, profile, authLoading]);

  const refreshStatus = useCallback(async () => {
    if (!user?.id) return;
    await applyStatus(user.id);
  }, [user?.id, applyStatus]);

  const refreshEvents = useCallback(
    async (startDate: string, endDate: string, force = false) => {
      if (status !== "ready") return [];
      const selected = selectedRef.current;
      if (selected.length === 0) return [];

      const start = new Date(`${startDate}T00:00:00`).getTime();
      const end = new Date(`${endDate}T00:00:00`).getTime() + 86_400_000;
      if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return [];

      const selectedKey = selected.join("|");
      const loaded = loadedRangeRef.current;
      const fresh = lastFetchedAt !== null && Date.now() - lastFetchedAt < 5 * 60 * 1000;
      if (!force && fresh && loaded && loaded.selectedKey === selectedKey && start >= loaded.start && end <= loaded.end) {
        return events;
      }
      if (fetchingRef.current) return events;

      fetchingRef.current = true;
      setLoadingEvents(true);
      try {
        const result = await fetchGoogleEvents({
          timeMin: googleBoundary(startDate),
          timeMax: googleBoundary(endDate, true),
          calendarIds: selected,
        });
        if (!mountedRef.current) return result.events;
        setEvents(result.events);
        setEventErrors(result.calendarErrors ?? []);
        setLastFetchedAt(Date.now());
        loadedRangeRef.current = { start, end, selectedKey };
        setStatus("ready");
        return result.events;
      } catch (caught) {
        if (!mountedRef.current) return [];
        const message = caught instanceof Error ? caught.message : "Google Calendar events could not be loaded.";
        if (/owner/i.test(message)) {
          setStatus("forbidden");
          setError(message);
        } else {
          setEventErrors([{ calendarId: "all", message }]);
        }
        return [];
      } finally {
        if (mountedRef.current) setLoadingEvents(false);
        fetchingRef.current = false;
      }
    },
    [status, lastFetchedAt, events],
  );

  const setSelectedIds = useCallback(
    (ids: string[]) => {
      const next = [...new Set(ids)].filter((id) => calendars.some((calendar) => calendar.id === id)).slice(0, 5);
      setSelectedIdsState(next);
      selectedRef.current = next;
      setEvents([]);
      setEventErrors([]);
      setLastFetchedAt(null);
      loadedRangeRef.current = null;
      if (user?.id) {
        void saveCalendarSettings(user.id, { selected_calendar_ids: next }).then((result) => {
          if (result.error && mountedRef.current) setEventErrors([{ calendarId: "settings", message: result.error }]);
        });
      }
    },
    [calendars, user?.id],
  );

  const setPushCalendarId = useCallback(
    (id: string) => {
      const next = calendars.some((calendar) => calendar.id === id && calendar.writable) ? id : "";
      setPushCalendarIdState(next);
      if (user?.id) {
        void saveCalendarSettings(user.id, { push_calendar_id: next || null }).then((result) => {
          if (result.error && mountedRef.current) setEventErrors([{ calendarId: "settings", message: result.error }]);
        });
      }
    },
    [calendars, user?.id],
  );

  const clearEvents = useCallback(() => {
    setEvents([]);
    setEventErrors([]);
    setLastFetchedAt(null);
    loadedRangeRef.current = null;
  }, []);

  const value = useMemo<CalendarContextValue>(
    () => ({
      status,
      error,
      account,
      calendars,
      selectedIds,
      pushCalendarId,
      events,
      eventErrors,
      loadingEvents,
      lastFetchedAt,
      refreshStatus,
      refreshEvents,
      setSelectedIds,
      setPushCalendarId,
      clearEvents,
    }),
    [
      status,
      error,
      account,
      calendars,
      selectedIds,
      pushCalendarId,
      events,
      eventErrors,
      loadingEvents,
      lastFetchedAt,
      refreshStatus,
      refreshEvents,
      setSelectedIds,
      setPushCalendarId,
      clearEvents,
    ],
  );

  return <CalendarContext.Provider value={value}>{children}</CalendarContext.Provider>;
}

/** Calendar context for read-only previews: no account, no events, no requests. */
export function StaticCalendarProvider({ children }: { children: ReactNode }) {
  const value = useMemo<CalendarContextValue>(
    () => ({
      status: "signed_out",
      error: null,
      account: null,
      calendars: [],
      selectedIds: [],
      pushCalendarId: "",
      events: [],
      eventErrors: [],
      loadingEvents: false,
      lastFetchedAt: null,
      refreshStatus: async () => {},
      refreshEvents: async () => [],
      setSelectedIds: () => {},
      setPushCalendarId: () => {},
      clearEvents: () => {},
    }),
    [],
  );
  return <CalendarContext.Provider value={value}>{children}</CalendarContext.Provider>;
}

export function useCalendar(): CalendarContextValue {
  const value = useContext(CalendarContext);
  if (!value) throw new Error("useCalendar must be used inside CalendarProvider");
  return value;
}
