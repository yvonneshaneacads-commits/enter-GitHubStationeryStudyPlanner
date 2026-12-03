// Google Calendar bridge for Pudding Planner.
// Connector credentials are provisioned by deployment; the browser never sees them.
// Only the planner owner account may read or write the connected Google Calendar.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const CONNECTOR_TOKEN_ENV = "CONNECTOR_RUNTIME_TOKEN_6b487db1b3a7_1594";
const GATEWAY = "https://api.enter.pro/code/api/v1/edge-function/connectors/operations";
const OPERATIONS = {
  identity: "f721b8b8-07b6-403c-8eaf-9341915c6dee",
  calendars: "262ce683-cace-4988-bcf6-93704b0748a9",
  events: "7a994d65-ecb3-4d3e-adfe-623553635eda",
  create: "18ca52e9-f098-4a53-bce0-0b800d4f52b2",
  update: "670bdc46-7522-4cb2-9499-d8e205ba5532",
  remove: "88c4192b-3f88-4e8f-bca4-52be0fcfe57f",
} as const;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

type Json = Record<string, unknown>;

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function fail(status: number, code: string, message: string): Response {
  return json(status, { error: { code, message } });
}

function text(value: unknown, max = 500): string {
  return typeof value === "string" ? value.slice(0, max) : "";
}

function record(value: unknown): Json {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Json) : {};
}

function unwrapDeep(value: unknown): unknown {
  let current = value;
  for (let index = 0; index < 4; index += 1) {
    if (!current || typeof current !== "object" || Array.isArray(current)) break;
    const item = current as Json;
    const next = item.response_data ?? item.data;
    if (next === undefined || next === null) break;
    current = next;
  }
  return current;
}

function arrayFrom(value: unknown, keys: string[]): unknown[] {
  if (Array.isArray(value)) return value;
  const item = record(value);
  for (const key of keys) {
    if (Array.isArray(item[key])) return item[key] as unknown[];
  }
  return [];
}

async function callOperation(operationId: string, input: Json): Promise<unknown> {
  const token = Deno.env.get(CONNECTOR_TOKEN_ENV);
  if (!token) throw new Error("The Google Calendar connection is not provisioned for this project.");

  let response: Response;
  try {
    response = await fetch(`${GATEWAY}/${operationId}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ input }),
      signal: AbortSignal.timeout(25_000),
    });
  } catch (error) {
    console.error("calendar gateway request failed", error instanceof Error ? error.name : "unknown");
    throw new Error("Google Calendar did not respond. Try again in a moment.");
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const errorBody = record(record(payload).error);
    const message = text(errorBody.message, 300);
    console.error("calendar gateway rejected", response.status, text(errorBody.code, 80));
    throw new Error(message || `Google Calendar request failed (${response.status}).`);
  }

  return unwrapDeep(payload);
}

function normaliseCalendar(raw: unknown) {
  const item = record(raw);
  const accessRole = text(item.accessRole ?? item.access_role, 40);
  return {
    id: text(item.id, 300),
    name: text(item.summaryOverride ?? item.summary ?? item.title ?? item.name, 160) || "Google calendar",
    description: text(item.description, 300),
    primary: item.primary === true || text(item.id, 300) === "primary",
    accessRole,
    writable: ["owner", "writer", "writerWithoutPrivateAccess"].includes(accessRole),
    color: text(item.backgroundColor ?? item.background_color ?? item.color, 40),
    timeZone: text(item.timeZone ?? item.time_zone, 80),
    selected: item.selected !== false,
  };
}

function normaliseEvent(raw: unknown, calendarId: string) {
  const item = record(raw);
  const startRaw = item.start;
  const endRaw = item.end;
  const startObject = record(startRaw);
  const endObject = record(endRaw);
  const start = typeof startRaw === "string" ? startRaw : text(startObject.dateTime ?? startObject.date, 60);
  const end = typeof endRaw === "string" ? endRaw : text(endObject.dateTime ?? endObject.date, 60);
  const extended = record(item.extendedProperties ?? item.extended_properties);
  const privateProps = record(extended.private);
  const status = text(item.status, 20) || "confirmed";
  if (!start || status === "cancelled") return null;
  return {
    id: text(item.id, 400),
    calendarId,
    title: text(item.summary ?? item.title, 250) || "(untitled event)",
    description: text(item.description, 600),
    location: text(item.location, 240),
    start,
    end: end || start,
    allDay: start.length === 10,
    status,
    updated: text(item.updated, 60),
    htmlLink: text(item.htmlLink ?? item.html_link, 800),
    plannerRef: text(privateProps.puddingRef, 120),
  };
}

function normaliseCreated(value: unknown, calendarId: string) {
  const item = record(value);
  const event = record(item.event ?? item.response_data);
  const source = Object.keys(event).length > 0 ? event : item;
  return {
    id: text(source.id ?? source.event_id, 400),
    htmlLink: text(source.htmlLink ?? source.html_link, 800),
    updated: text(source.updated, 60),
    calendarId,
  };
}

function isoWithOffset(value: unknown): string | null {
  const candidate = text(value, 40);
  if (!candidate) return null;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?(\.\d+)?(Z|[+-]\d{2}:\d{2})$/.test(candidate)) return null;
  const date = new Date(candidate);
  return Number.isNaN(date.getTime()) ? null : candidate;
}

function isoDate(value: unknown): string | null {
  const candidate = text(value, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(candidate) ? candidate : null;
}

function timeZoneName(value: unknown): string {
  const zone = text(value, 80);
  return /^[A-Za-z][A-Za-z0-9_+-]*(\/[A-Za-z][A-Za-z0-9_+-]*)+$|^UTC$/.test(zone) ? zone : "UTC";
}

function plannerRef(value: unknown, kind: unknown): { ref: string; kind: "block" | "deadline" } | null {
  const ref = text(value, 120);
  if (!/^(block|deadline):[A-Za-z0-9_-]{1,80}$/.test(ref)) return null;
  const prefix = ref.startsWith("block:") ? "block" : "deadline";
  if (kind !== undefined && kind !== prefix) return null;
  return { ref, kind: prefix as "block" | "deadline" };
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return fail(405, "METHOD_NOT_ALLOWED", "Use POST.");

  const authorization = request.headers.get("Authorization") ?? "";
  if (!authorization.startsWith("Bearer ")) return fail(401, "AUTH_REQUIRED", "Sign in to use Google Calendar.");
  const accessToken = authorization.slice("Bearer ".length).trim();
  if (!accessToken) return fail(401, "AUTH_REQUIRED", "Sign in to use Google Calendar.");

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!supabaseUrl || !anonKey) return fail(500, "BACKEND_NOT_CONFIGURED", "Calendar credentials are unavailable.");

  const supabase = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: userData, error: userError } = await supabase.auth.getUser(accessToken);
  if (userError || !userData.user) return fail(401, "AUTH_REQUIRED", "Your session has expired. Sign in again.");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", userData.user.id)
    .maybeSingle();
  if (profile?.role !== "owner") {
    return fail(403, "CALENDAR_OWNER_ONLY", "Only the planner owner account can use the connected Google Calendar.");
  }

  let body: Json;
  try {
    body = record(await request.json());
  } catch {
    return fail(400, "INVALID_BODY", "Send a JSON body.");
  }

  const action = text(body.action, 30);

  try {
    if (action === "status") {
      const [identityRaw, calendarsRaw] = await Promise.all([
        callOperation(OPERATIONS.identity, {}),
        callOperation(OPERATIONS.calendars, { input: { max_results: 100, show_hidden: false } }),
      ]);
      const identity = record(identityRaw);
      const calendars = arrayFrom(calendarsRaw, ["items", "calendars", "calendar_list", "summary_view"])
        .map(normaliseCalendar)
        .filter((item) => item.id)
        .slice(0, 100);
      return json(200, {
        account: {
          email: text(identity.email ?? identity.account_email, 200),
          displayName: text(identity.displayName ?? identity.display_name ?? identity.name, 120),
          timeZone: text(identity.timeZone ?? identity.time_zone, 80),
          primaryCalendarId: text(identity.primaryCalendarId ?? identity.primary_calendar_id, 300),
        },
        calendars,
      });
    }

    if (action === "events") {
      const timeMin = isoWithOffset(body.timeMin);
      const timeMax = isoWithOffset(body.timeMax);
      if (!timeMin || !timeMax) return fail(400, "INVALID_RANGE", "Choose a valid calendar range.");
      const span = new Date(timeMax).getTime() - new Date(timeMin).getTime();
      if (span <= 0 || span > 120 * 24 * 3600 * 1000) return fail(400, "INVALID_RANGE", "The calendar range must be under 120 days.");

      const calendarIds = Array.isArray(body.calendarIds)
        ? [...new Set(body.calendarIds.filter((item): item is string => typeof item === "string" && item.length > 0 && item.length < 300))].slice(0, 5)
        : ["primary"];
      if (calendarIds.length === 0) return fail(400, "NO_CALENDAR", "Choose at least one Google calendar.");

      const events: unknown[] = [];
      const calendarErrors: { calendarId: string; message: string }[] = [];
      for (const calendarId of calendarIds) {
        try {
          let pageToken: string | undefined;
          for (let page = 0; page < 3; page += 1) {
            const raw = await callOperation(OPERATIONS.events, {
              calendarId,
              timeMin,
              timeMax,
              singleEvents: true,
              orderBy: "startTime",
              showDeleted: false,
              maxResults: 250,
              ...(pageToken ? { pageToken } : {}),
            });
            for (const item of arrayFrom(raw, ["items", "events"])) {
              const normalised = normaliseEvent(item, calendarId);
              if (normalised) events.push(normalised);
            }
            const recordRaw = record(raw);
            const next = text(recordRaw.nextPageToken ?? recordRaw.next_page_token, 400);
            if (!next) break;
            pageToken = next;
          }
        } catch (error) {
          calendarErrors.push({
            calendarId,
            message: error instanceof Error ? error.message : "That calendar could not be read.",
          });
        }
      }

      events.sort((a, b) => {
        const left = record(a).start;
        const right = record(b).start;
        return text(left, 40).localeCompare(text(right, 40));
      });

      return json(200, { events: events.slice(0, 750), calendarErrors });
    }

    if (action === "create") {
      const calendarId = text(body.calendarId, 300) || "primary";
      const summary = text(body.title, 200);
      if (!summary) return fail(400, "INVALID_TITLE", "Give the event a title.");
      const ref = plannerRef(body.plannerRef, body.plannerKind);
      if (!ref) return fail(400, "INVALID_REF", "The planner reference for this event is invalid.");

      const description = text(body.description, 1500);
      const location = text(body.location, 240);
      const timezone = timeZoneName(body.timeZone);
      const startDate = isoDate(body.startDate);
      const endDate = isoDate(body.endDate);
      const startDateTime = isoWithOffset(body.startDateTime);
      const endDateTime = isoWithOffset(body.endDateTime);

      const common: Json = {
        calendar_id: calendarId,
        summary,
        description: description || undefined,
        location: location || undefined,
        visibility: "private",
        transparency: body.transparency === "transparent" ? "transparent" : "opaque",
        send_updates: "none",
        exclude_organizer: true,
        create_meeting_room: false,
        extended_properties: {
          private: {
            puddingApp: "pudding-planner",
            puddingKind: ref.kind,
            puddingRef: ref.ref,
          },
        },
      };

      let input: Json;
      if (startDate && endDate) {
        if (startDate >= endDate) return fail(400, "INVALID_RANGE", "The event end date must be after its start date.");
        input = { ...common, start_date: startDate, end_date: endDate, timezone };
      } else if (startDateTime && endDateTime) {
        if (new Date(endDateTime).getTime() <= new Date(startDateTime).getTime()) {
          return fail(400, "INVALID_RANGE", "The event end time must be after its start time.");
        }
        input = { ...common, start_datetime: startDateTime, end_datetime: endDateTime, timezone };
      } else {
        return fail(400, "INVALID_RANGE", "Send either an all-day range or a timed range.");
      }

      const created = await callOperation(OPERATIONS.create, input);
      const normalised = normaliseCreated(created, calendarId);
      if (!normalised.id) return fail(502, "CREATE_UNCONFIRMED", "Google did not return the created event id. Refresh before retrying.");
      return json(200, { event: normalised });
    }

    if (action === "update") {
      const calendarId = text(body.calendarId, 300) || "primary";
      const eventId = text(body.eventId, 400);
      if (!eventId) return fail(400, "INVALID_EVENT", "Choose an event to update.");
      const summary = text(body.title, 200);
      const timezone = timeZoneName(body.timeZone);
      const startDate = isoDate(body.startDate);
      const endDate = isoDate(body.endDate);
      const startDateTime = isoWithOffset(body.startDateTime);
      const endDateTime = isoWithOffset(body.endDateTime);

      const input: Json = {
        calendar_id: calendarId,
        event_id: eventId,
        send_updates: "none",
        timezone,
        ...(summary ? { summary } : {}),
        ...(body.description !== undefined ? { description: text(body.description, 1500) } : {}),
        ...(body.location !== undefined ? { location: text(body.location, 240) } : {}),
        ...(startDate && endDate ? { start_time: startDate, end_time: endDate } : {}),
        ...(startDateTime && endDateTime ? { start_time: startDateTime, end_time: endDateTime } : {}),
      };
      if (!startDate && !startDateTime) return fail(400, "INVALID_RANGE", "Send the event's new time.");

      const updated = await callOperation(OPERATIONS.update, input);
      return json(200, { event: normaliseCreated(updated, calendarId) });
    }

    if (action === "delete") {
      const calendarId = text(body.calendarId, 300) || "primary";
      const eventId = text(body.eventId, 400);
      if (!eventId) return fail(400, "INVALID_EVENT", "Choose an event to remove.");
      await callOperation(OPERATIONS.remove, { calendar_id: calendarId, event_id: eventId, send_updates: "none" });
      return json(200, { ok: true });
    }

    return fail(400, "UNKNOWN_ACTION", "Unknown calendar action.");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Google Calendar request failed.";
    return fail(502, "CALENDAR_REQUEST_FAILED", message);
  }
});
