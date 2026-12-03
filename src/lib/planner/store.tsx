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
import { loadLocal, newWorkspace, saveLocal } from "./storage.ts";
import type { PlannerData } from "./types.ts";
import { todayIso } from "./date.ts";

interface PlannerContextValue {
  data: PlannerData | null;
  ready: boolean;
  today: string;
  storageError: string | null;
  update: (recipe: (draft: PlannerData) => PlannerData) => void;
  replace: (next: PlannerData) => void;
  startFresh: () => void;
  dismissStorageError: () => void;
}

const PlannerContext = createContext<PlannerContextValue | null>(null);

export function PlannerProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<PlannerData | null>(null);
  const [ready, setReady] = useState(false);
  const [today, setToday] = useState("");
  const [storageError, setStorageError] = useState<string | null>(null);
  const hydrated = useRef(false);

  useEffect(() => {
    const loaded = loadLocal();
    setData(loaded.data);
    setToday(todayIso());
    hydrated.current = true;
    setReady(true);
  }, []);

  useEffect(() => {
    if (!hydrated.current || !data) return;
    const timer = window.setTimeout(() => {
      const result = saveLocal(data);
      setStorageError(result.ok ? null : result.error ?? "Could not save to this browser.");
    }, 500);
    return () => window.clearTimeout(timer);
  }, [data]);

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

  const dismissStorageError = useCallback(() => setStorageError(null), []);

  const value = useMemo(
    () => ({
      data,
      ready,
      today,
      storageError,
      update,
      replace,
      startFresh,
      dismissStorageError,
    }),
    [data, ready, today, storageError, update, replace, startFresh, dismissStorageError],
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
