import { supabase } from "@/integrations/supabase/client";
import { validateImported } from "@/lib/planner/storage";
import type { PlannerData } from "@/lib/planner/types";
import type { Json } from "@/integrations/supabase/types";

const MARKER_KEY = "pudding-planner:cloud-marker:v1";
export const MAX_SYNC_BYTES = 4_000_000;

export interface CloudSnapshot {
  document: PlannerData;
  revision: number;
  updatedAt: string;
}

export interface SyncMarker {
  userId: string;
  revision: number;
  updatedAt: string;
  hash: string;
}

export function readSyncMarker(): SyncMarker | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(MARKER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SyncMarker;
    return typeof parsed?.userId === "string" && typeof parsed?.revision === "number" && typeof parsed?.hash === "string"
      ? parsed
      : null;
  } catch {
    return null;
  }
}

export function writeSyncMarker(marker: SyncMarker): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(MARKER_KEY, JSON.stringify(marker));
  } catch {
    // Local storage may be full; the marker is only a convenience.
  }
}

export function clearSyncMarker(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(MARKER_KEY);
  } catch {
    // ignore
  }
}

export function serialisePlanner(data: PlannerData): string {
  return JSON.stringify({ ...data, updatedAt: "" });
}

export function hashPlanner(data: PlannerData): string {
  const text = serialisePlanner(data);
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16);
}

export function plannerByteSize(data: PlannerData): number {
  const json = JSON.stringify(data);
  if (typeof TextEncoder !== "undefined") return new TextEncoder().encode(json).length;
  return json.length * 2;
}

export function isMeaningfulLocal(data: PlannerData): boolean {
  if (data.settings.sample) return false;
  return (
    data.courses.length > 0 ||
    data.cards.length > 0 ||
    data.goals.length > 0 ||
    data.blocks.length > 0 ||
    Object.keys(data.days).length > 0 ||
    Object.keys(data.weeks).length > 0 ||
    Object.keys(data.months).length > 0
  );
}

export async function fetchSnapshot(userId: string): Promise<{ snapshot: CloudSnapshot | null; error?: string }> {
  const { data, error } = await supabase
    .from("planner_snapshots")
    .select("document, revision, updated_at")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) return { snapshot: null, error: "Could not load your synced planner. " + error.message };
  if (!data) return { snapshot: null };

  const validation = validateImported(data.document);
  if (!validation.ok || !validation.data) {
    return { snapshot: null, error: "The synced planner copy is damaged. Export a local backup before replacing it." };
  }
  return {
    snapshot: {
      document: validation.data,
      revision: Number(data.revision) || 1,
      updatedAt: data.updated_at,
    },
  };
}

export async function insertSnapshot(
  userId: string,
  data: PlannerData,
): Promise<{ snapshot: CloudSnapshot | null; error?: string }> {
  const now = new Date().toISOString();
  const { data: row, error } = await supabase
    .from("planner_snapshots")
    .insert({
      user_id: userId,
      document: data as unknown as Json,
      revision: 1,
      updated_at: now,
    })
    .select("document, revision, updated_at")
    .single();

  if (error || !row) return { snapshot: null, error: "Could not upload this planner to your account. " + (error?.message ?? "") };
  return {
    snapshot: { document: data, revision: Number(row.revision) || 1, updatedAt: row.updated_at },
  };
}

export async function updateSnapshot(
  userId: string,
  data: PlannerData,
  expectedRevision: number,
): Promise<{ snapshot: CloudSnapshot | null; conflict?: boolean; error?: string }> {
  const now = new Date().toISOString();
  const { data: row, error } = await supabase
    .from("planner_snapshots")
    .update({
      document: data as unknown as Json,
      revision: expectedRevision + 1,
      updated_at: now,
    })
    .eq("user_id", userId)
    .eq("revision", expectedRevision)
    .select("document, revision, updated_at")
    .maybeSingle();

  if (error) return { snapshot: null, error: "Could not save to your account. " + error.message };
  if (!row) return { snapshot: null, conflict: true };
  return {
    snapshot: { document: data, revision: Number(row.revision) || expectedRevision + 1, updatedAt: row.updated_at },
  };
}
