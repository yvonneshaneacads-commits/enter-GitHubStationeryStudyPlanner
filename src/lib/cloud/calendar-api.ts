import { supabase } from "@/integrations/supabase/client";

export const CALENDAR_FUNCTION = "google-calendar-6b487db1b3a7";

export interface GoogleAccount {
  email: string;
  displayName: string;
  timeZone: string;
  primaryCalendarId: string;
}

export interface GoogleCalendarSource {
  id: string;
  name: string;
  description: string;
  primary: boolean;
  accessRole: string;
  writable: boolean;
  color: string;
  timeZone: string;
  selected: boolean;
}

export interface GoogleEvent {
  id: string;
  calendarId: string;
  title: string;
  description: string;
  location: string;
  start: string;
  end: string;
  allDay: boolean;
  status: string;
  updated: string;
  htmlLink: string;
  plannerRef: string;
}

export interface CalendarStatus {
  account: GoogleAccount;
  calendars: GoogleCalendarSource[];
}

export interface CalendarEventsResult {
  events: GoogleEvent[];
  calendarErrors: { calendarId: string; message: string }[];
}

export interface CalendarSettingsRow {
  user_id: string;
  account_email: string | null;
  selected_calendar_ids: string[];
  push_calendar_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface CalendarLinkRow {
  id: string;
  user_id: string;
  planner_kind: "block" | "deadline";
  planner_id: string;
  calendar_id: string;
  google_event_id: string;
  google_updated: string | null;
  title: string | null;
  created_at: string;
  updated_at: string;
}

async function invokeCalendar<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke(CALENDAR_FUNCTION, {
    body,
    headers: { "Content-Type": "application/json" },
  });

  if (error) {
    let message = error.message || "Google Calendar request failed.";
    const context = (error as unknown as { context?: Response }).context;
    if (context && typeof context.clone === "function") {
      try {
        const parsed = (await context.clone().json()) as { error?: { message?: string } };
        if (parsed?.error?.message) message = parsed.error.message;
      } catch {
        // Keep the transport message.
      }
    }
    throw new Error(message);
  }

  const payload = data as { error?: { message?: string } } | null;
  if (payload && typeof payload === "object" && payload.error) {
    throw new Error(payload.error.message ?? "Google Calendar request failed.");
  }
  return data as T;
}

export async function fetchCalendarStatus(): Promise<CalendarStatus> {
  return invokeCalendar<CalendarStatus>({ action: "status" });
}

export async function fetchGoogleEvents(params: {
  timeMin: string;
  timeMax: string;
  calendarIds: string[];
}): Promise<CalendarEventsResult> {
  return invokeCalendar<CalendarEventsResult>({
    action: "events",
    timeMin: params.timeMin,
    timeMax: params.timeMax,
    calendarIds: params.calendarIds,
  });
}

export async function createGoogleEvent(params: {
  calendarId: string;
  title: string;
  description?: string;
  location?: string;
  plannerRef: string;
  plannerKind: "block" | "deadline";
  allDay: boolean;
  startDate?: string;
  endDate?: string;
  startDateTime?: string;
  endDateTime?: string;
  timeZone: string;
}): Promise<{ id: string; htmlLink: string; updated: string; calendarId: string }> {
  const result = await invokeCalendar<{ event: { id: string; htmlLink: string; updated: string; calendarId: string } }>({
    action: "create",
    ...params,
  });
  return result.event;
}

export async function updateGoogleEvent(params: {
  calendarId: string;
  eventId: string;
  title: string;
  description?: string;
  allDay: boolean;
  startDate?: string;
  endDate?: string;
  startDateTime?: string;
  endDateTime?: string;
  timeZone: string;
}): Promise<{ id: string; htmlLink: string; updated: string; calendarId: string }> {
  const result = await invokeCalendar<{ event: { id: string; htmlLink: string; updated: string; calendarId: string } }>({
    action: "update",
    ...params,
  });
  return result.event;
}

export async function deleteGoogleEvent(calendarId: string, eventId: string): Promise<void> {
  await invokeCalendar<{ ok: boolean }>({ action: "delete", calendarId, eventId });
}

export async function loadCalendarSettings(userId: string): Promise<{ settings: CalendarSettingsRow | null; error?: string }> {
  const { data, error } = await supabase.from("calendar_settings").select("*").eq("user_id", userId).maybeSingle();
  if (error) return { settings: null, error: "Could not load Google Calendar preferences." };
  return { settings: (data as CalendarSettingsRow | null) ?? null };
}

export async function saveCalendarSettings(
  userId: string,
  patch: Partial<Pick<CalendarSettingsRow, "account_email" | "selected_calendar_ids" | "push_calendar_id">>,
): Promise<{ settings: CalendarSettingsRow | null; error?: string }> {
  const { data, error } = await supabase
    .from("calendar_settings")
    .upsert(
      {
        user_id: userId,
        ...patch,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" },
    )
    .select("*")
    .maybeSingle();
  if (error) return { settings: null, error: "Could not save Google Calendar preferences." };
  return { settings: (data as CalendarSettingsRow | null) ?? null };
}

export async function loadCalendarLinks(userId: string): Promise<{ links: CalendarLinkRow[]; error?: string }> {
  const { data, error } = await supabase.from("calendar_links").select("*").eq("user_id", userId).order("created_at");
  if (error) return { links: [], error: "Could not load the Google event links." };
  return { links: (data ?? []) as CalendarLinkRow[] };
}

export async function insertCalendarLink(row: {
  user_id: string;
  planner_kind: "block" | "deadline";
  planner_id: string;
  calendar_id: string;
  google_event_id: string;
  google_updated: string | null;
  title: string;
}): Promise<{ link: CalendarLinkRow | null; error?: string }> {
  const { data, error } = await supabase.from("calendar_links").insert(row).select("*").maybeSingle();
  if (error) return { link: null, error: "The Google event was created but its link could not be saved." };
  return { link: (data as CalendarLinkRow | null) ?? null };
}

export async function updateCalendarLink(
  id: string,
  patch: Partial<Pick<CalendarLinkRow, "google_updated" | "title" | "calendar_id">>,
): Promise<{ error?: string }> {
  const { error } = await supabase
    .from("calendar_links")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("id", id);
  return error ? { error: "The Google event changed but its local link could not be updated." } : {};
}

export async function removeCalendarLink(id: string): Promise<{ error?: string }> {
  const { error } = await supabase.from("calendar_links").delete().eq("id", id);
  return error ? { error: "Could not remove the saved Google event link." } : {};
}
