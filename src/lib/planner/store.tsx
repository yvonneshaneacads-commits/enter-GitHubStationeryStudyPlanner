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
import { loadLocal, newWorkspace, saveLocal, saveSampleReference } from "./storage.ts";
import type { PlannerData } from "./types.ts";
import { todayIso } from "./date.ts";
import { useAuth } from "@/lib/cloud/auth";
import {
  fetchSnapshot,
  hashPlanner,
  insertSnapshot,
  isMeaningfulLocal,
  MAX_SYNC_BYTES,
  plannerByteSize,
  readSyncMarker,
  serialisePlanner,
  updateSnapshot,
  writeSyncMarker,
  type CloudSnapshot,
} from "@/lib/cloud/planner-sync";

export type CloudStatus = "local" | "loading" | "synced" | "saving" | "error" | "conflict";

export interface CloudConflict {
  remote: PlannerData;
  revision: number;
  updatedAt: string;
}

export interface CloudInfo {
  status: CloudStatus;
  error: string | null;
  lastSyncedAt: string | null;
  conflict: CloudConflict | null;
}

interface PlannerContextValue {
  data: PlannerData | null;
  ready: boolean;
  today: string;
  storageError: string | null;
  cloud: CloudInfo;
  update: (recipe: (draft: PlannerData) => PlannerData) => void;
  replace: (next: PlannerData) => void;
  startFresh: () => void;
  startOwnWorkspace: () => { ok: boolean; error?: string };
  dismissStorageError: () => void;
  syncNow: () => void;
  resolveCloudConflict: (choice: "cloud" | "local") => void;
}

const PlannerContext = createContext<PlannerContextValue | null>(null);

export function PlannerProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [data, setData] = useState<PlannerData | null>(null);
  const [ready, setReady] = useState(false);
  const [today, setToday] = useState("");
  const [storageError, setStorageError] = useState<string | null>(null);
  const [cloudStatus, setCloudStatus] = useState<CloudStatus>("local");
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [conflict, setConflict] = useState<CloudConflict | null>(null);

  const hydrated = useRef(false);
  const dataRef = useRef<PlannerData | null>(null);
  const userRef = useRef(user);
  const remoteRevisionRef = useRef<number | null>(null);
  const lastPushedSigRef = useRef<string | null>(null);
  const blockedRef = useRef(false);
  const pushingRef = useRef(false);
  const requestRef = useRef(0);
  const conflictRef = useRef<CloudConflict | null>(null);

  useEffect(() => {
    const loaded = loadLocal();
    dataRef.current = loaded.data;
    setData(loaded.data);
    setToday(todayIso());
    hydrated.current = true;
    setReady(true);
  }, []);

  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  useEffect(() => {
    if (!hydrated.current || !data) return;
    const timer = window.setTimeout(() => {
      const result = saveLocal(data);
      setStorageError(result.ok ? null : result.error ?? "Could not save to this browser.");
    }, 500);
    return () => window.clearTimeout(timer);
  }, [data]);

  const setConflictState = useCallback((snapshot: CloudSnapshot) => {
    const next = { remote: snapshot.document, revision: snapshot.revision, updatedAt: snapshot.updatedAt };
    conflictRef.current = next;
    blockedRef.current = true;
    setConflict(next);
    setCloudStatus("conflict");
    setCloudError("This planner changed in two places. Choose which copy to keep.");
  }, []);

  const adoptCloud = useCallback((snapshot: CloudSnapshot, userId: string) => {
    lastPushedSigRef.current = serialisePlanner(snapshot.document);
    remoteRevisionRef.current = snapshot.revision;
    blockedRef.current = false;
    conflictRef.current = null;
    setConflict(null);
    setCloudError(null);
    setCloudStatus("synced");
    setLastSyncedAt(snapshot.updatedAt);
    setData(snapshot.document);
    writeSyncMarker({
      userId,
      revision: snapshot.revision,
      updatedAt: snapshot.updatedAt,
      hash: hashPlanner(snapshot.document),
    });
  }, []);

  const pushCurrent = useCallback(async (forceRevision?: number) => {
    const authUser = userRef.current;
    const current = dataRef.current;
    if (!authUser || !current) return;
    if (blockedRef.current && forceRevision === undefined) return;
    if (pushingRef.current) return;

    const signature = serialisePlanner(current);
    if (forceRevision === undefined && signature === lastPushedSigRef.current) {
      setCloudStatus("synced");
      return;
    }

    const size = plannerByteSize(current);
    if (size > MAX_SYNC_BYTES) {
      setCloudStatus("error");
      setCloudError(
        `This planner is ${(size / 1_000_000).toFixed(1)} MB, above the ${(MAX_SYNC_BYTES / 1_000_000).toFixed(0)} MB sync limit. Remove large photos or export a backup.`,
      );
      return;
    }

    pushingRef.current = true;
    setCloudStatus("saving");
    setCloudError(null);
    try {
      if (remoteRevisionRef.current === null) {
        const result = await insertSnapshot(authUser.id, current);
        if (result.error || !result.snapshot) throw new Error(result.error ?? "The cloud copy could not be created.");
        remoteRevisionRef.current = result.snapshot.revision;
        lastPushedSigRef.current = signature;
        setLastSyncedAt(result.snapshot.updatedAt);
        setCloudStatus("synced");
        writeSyncMarker({
          userId: authUser.id,
          revision: result.snapshot.revision,
          updatedAt: result.snapshot.updatedAt,
          hash: hashPlanner(current),
        });
      } else {
        const expected = forceRevision ?? remoteRevisionRef.current;
        const result = await updateSnapshot(authUser.id, current, expected);
        if (result.conflict) {
          const remote = await fetchSnapshot(authUser.id);
          if (remote.snapshot) {
            remoteRevisionRef.current = remote.snapshot.revision;
            setConflictState(remote.snapshot);
          } else {
            setCloudStatus("error");
            setCloudError(remote.error ?? "Could not resolve the sync conflict.");
          }
          return;
        }
        if (result.error || !result.snapshot) throw new Error(result.error ?? "The cloud copy could not be saved.");
        remoteRevisionRef.current = result.snapshot.revision;
        lastPushedSigRef.current = signature;
        setLastSyncedAt(result.snapshot.updatedAt);
        setCloudStatus("synced");
        writeSyncMarker({
          userId: authUser.id,
          revision: result.snapshot.revision,
          updatedAt: result.snapshot.updatedAt,
          hash: hashPlanner(current),
        });
      }
    } catch (error) {
      setCloudStatus("error");
      setCloudError(error instanceof Error ? error.message : "Could not sync your planner.");
    } finally {
      pushingRef.current = false;
    }
  }, [setConflictState]);

  useEffect(() => {
    if (!ready || !dataRef.current) return;
    if (!user) {
      remoteRevisionRef.current = null;
      blockedRef.current = false;
      conflictRef.current = null;
      setConflict(null);
      setCloudStatus("local");
      setCloudError(null);
      setLastSyncedAt(null);
      return;
    }

    const requestId = requestRef.current + 1;
    requestRef.current = requestId;
    setCloudStatus("loading");
    setCloudError(null);

    void (async () => {
      const local = dataRef.current;
      if (!local) return;
      const remote = await fetchSnapshot(user.id);
      if (requestRef.current !== requestId) return;
      if (remote.error) {
        setCloudStatus("error");
        setCloudError(remote.error);
        return;
      }

      const marker = readSyncMarker();
      const localHash = hashPlanner(local);

      if (marker && marker.userId !== user.id) {
        // Local data belongs to another account. Never upload it into this one.
        if (remote.snapshot) {
          adoptCloud(remote.snapshot, user.id);
        } else {
          const fresh = newWorkspace();
          remoteRevisionRef.current = null;
          blockedRef.current = false;
          conflictRef.current = null;
          setConflict(null);
          dataRef.current = fresh;
          setData(fresh);
          void pushCurrent();
        }
        return;
      }

      if (!remote.snapshot) {
        remoteRevisionRef.current = null;
        void pushCurrent();
        return;
      }

      const remoteHash = hashPlanner(remote.snapshot.document);
      remoteRevisionRef.current = remote.snapshot.revision;

      if (localHash === remoteHash) {
        adoptCloud(remote.snapshot, user.id);
        return;
      }

      if (marker && marker.userId === user.id) {
        if (marker.hash === localHash) {
          adoptCloud(remote.snapshot, user.id);
          return;
        }
        if (remote.snapshot.revision === marker.revision) {
          blockedRef.current = false;
          void pushCurrent();
          return;
        }
        setConflictState(remote.snapshot);
        return;
      }

      if (!isMeaningfulLocal(local)) {
        adoptCloud(remote.snapshot, user.id);
        return;
      }

      setConflictState(remote.snapshot);
    })();
  }, [user?.id, ready, adoptCloud, pushCurrent, setConflictState]);

  useEffect(() => {
    if (!ready || !data || !user) return;
    if (cloudStatus !== "synced") return;
    if (blockedRef.current) return;
    const signature = serialisePlanner(data);
    if (signature === lastPushedSigRef.current) return;
    const timer = window.setTimeout(() => {
      void pushCurrent();
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [data, ready, user?.id, cloudStatus, pushCurrent]);

  const update = useCallback((recipe: (draft: PlannerData) => PlannerData) => {
    setData((current) => {
      if (!current) return current;
      return { ...recipe(current), updatedAt: new Date().toISOString() };
    });
  }, []);

  const replace = useCallback((next: PlannerData) => {
    setData(next);
    const result = saveLocal(next);
    setStorageError(result.ok ? null : result.error ?? "Could not save to this browser.");
  }, []);

  const startFresh = useCallback(() => {
    replace(newWorkspace());
  }, [replace]);

  const startOwnWorkspace = useCallback(() => {
    const current = dataRef.current;
    if (!current) return { ok: false, error: "The planner is still loading." };
    if (current.settings.sample) {
      const saved = saveSampleReference(current);
      if (!saved.ok) return saved;
    }
    replace(newWorkspace());
    return { ok: true };
  }, [replace]);

  const dismissStorageError = useCallback(() => setStorageError(null), []);

  const syncNow = useCallback(() => {
    if (!userRef.current) {
      setCloudError("Sign in to sync this planner.");
      return;
    }
    if (blockedRef.current) {
      setCloudError("Resolve the conflicting copy before syncing.");
      return;
    }
    setCloudStatus("local");
    void pushCurrent();
  }, [pushCurrent]);

  const resolveCloudConflict = useCallback(
    (choice: "cloud" | "local") => {
      const authUser = userRef.current;
      const active = conflictRef.current;
      if (!authUser || !active) return;
      if (choice === "cloud") {
        adoptCloud({ document: active.remote, revision: active.revision, updatedAt: active.updatedAt }, authUser.id);
        return;
      }
      blockedRef.current = false;
      conflictRef.current = null;
      setConflict(null);
      setCloudStatus("local");
      void pushCurrent(active.revision);
    },
    [adoptCloud, pushCurrent],
  );

  const cloud = useMemo<CloudInfo>(
    () => ({ status: cloudStatus, error: cloudError, lastSyncedAt, conflict }),
    [cloudStatus, cloudError, lastSyncedAt, conflict],
  );

  const value = useMemo(
    () => ({
      data,
      ready,
      today,
      storageError,
      cloud,
      update,
      replace,
      startFresh,
      startOwnWorkspace,
      dismissStorageError,
      syncNow,
      resolveCloudConflict,
    }),
    [
      data,
      ready,
      today,
      storageError,
      cloud,
      update,
      replace,
      startFresh,
      startOwnWorkspace,
      dismissStorageError,
      syncNow,
      resolveCloudConflict,
    ],
  );

  return <PlannerContext.Provider value={value}>{children}</PlannerContext.Provider>;
}

/**
 * In-memory planner context for previewing the archived sample workspace.
 * Edits stay in this component tree: nothing is written to local storage and
 * nothing is pushed to the signed-in cloud copy.
 */
export function PreviewPlannerProvider({ data: initialData, children }: { data: PlannerData; children: ReactNode }) {
  const [data, setData] = useState<PlannerData>(initialData);
  const today = useMemo(() => todayIso(), []);
  const update = useCallback((recipe: (draft: PlannerData) => PlannerData) => {
    setData((current) => recipe(current));
  }, []);
  const noop = useCallback(() => {}, []);
  const value = useMemo<PlannerContextValue>(
    () => ({
      data,
      ready: true,
      today,
      storageError: null,
      cloud: { status: "local", error: null, lastSyncedAt: null, conflict: null },
      update,
      replace: (next) => setData(next),
      startFresh: noop,
      startOwnWorkspace: () => ({ ok: false, error: "This is a preview of the saved sample workspace." }),
      dismissStorageError: noop,
      syncNow: noop,
      resolveCloudConflict: noop,
    }),
    [data, today, update, noop],
  );
  return <PlannerContext.Provider value={value}>{children}</PlannerContext.Provider>;
}

export function usePlanner(): PlannerContextValue {
  const value = useContext(PlannerContext);
  if (!value) throw new Error("usePlanner must be used inside PlannerProvider");
  return value;
}
export function usePlannerData(): PlannerData {
  const { data } = usePlanner();
  if (!data) throw new Error("Planner data is not ready");
  return data;
}
