"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export type AppRole = "owner" | "member" | null;

export interface ProfileSummary {
  role: AppRole;
  email: string | null;
  displayName: string | null;
}

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  profile: ProfileSummary | null;
  loading: boolean;
  error: string | null;
  signInWithGoogle: () => Promise<void>;
  signInWithGoogleIdToken: (credential: string) => Promise<void>;
  signOut: () => Promise<void>;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function readOAuthError(): string | null {
  if (typeof window === "undefined") return null;
  const candidates = [new URLSearchParams(window.location.search), new URLSearchParams(window.location.hash.replace(/^#/, ""))];
  for (const params of candidates) {
    const message = params.get("error_description") ?? params.get("error");
    if (message) return message.replace(/\+/g, " ");
  }
  return null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<ProfileSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(readOAuthError());

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      setLoading(false);
    });

    supabase.auth
      .getSession()
      .then(({ data }) => {
        setSession(data.session ?? null);
        setUser(data.session?.user ?? null);
      })
      .catch(() => setError("Could not restore your session. Try signing in again."))
      .finally(() => setLoading(false));

    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!user?.id) {
      setProfile(null);
      return;
    }
    let cancelled = false;
    let attempts = 0;
    let timer = 0;

    const load = () => {
      void supabase
        .from("profiles")
        .select("role, email, display_name")
        .eq("id", user.id)
        .maybeSingle()
        .then(({ data, error: profileError }) => {
          if (cancelled) return;
          if (profileError && attempts < 2) {
            attempts += 1;
            timer = window.setTimeout(load, 800);
            return;
          }
          if (profileError) {
            setError("Signed in, but the account profile could not be read.");
            return;
          }
          if (!data && attempts < 3) {
            attempts += 1;
            timer = window.setTimeout(load, 700);
            return;
          }
          setProfile(
            data
              ? {
                  role: data.role === "owner" ? "owner" : "member",
                  email: data.email ?? user.email ?? null,
                  displayName: data.display_name ?? null,
                }
              : null,
          );
        });
    };

    timer = window.setTimeout(load, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [user?.id, user?.email]);

  const signInWithGoogle = useCallback(async () => {
    setError(null);
    const path = window.location.pathname.endsWith("/")
      ? window.location.pathname
      : window.location.pathname.replace(/\/[^/]*$/, "/");
    const redirectTo = `${window.location.origin}${path}`;
    const { error: signInError } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo,
        queryParams: { prompt: "select_account" },
      },
    });
    if (signInError) {
      setError(signInError.message || "Google sign-in could not start.");
    }
  }, []);

  const signInWithGoogleIdToken = useCallback(async (credential: string) => {
    setError(null);
    const { error: tokenError } = await supabase.auth.signInWithIdToken({
      provider: "google",
      token: credential,
    });
    if (tokenError) {
      const message = tokenError.message || "";
      setError(
        /bad id token|audience|invalid/i.test(message)
          ? "Google could not verify this sign-in. Add this site's address under Authorized JavaScript origins for the Google client, and make sure the same Client ID is configured in Enter Cloud."
          : message || "Google sign-in could not be completed.",
      );
    }
  }, []);

  const signOut = useCallback(async () => {
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) setError(signOutError.message || "Could not sign out.");
    setProfile(null);
  }, []);

  const clearError = useCallback(() => setError(null), []);

  const value = useMemo(
    () => ({ user, session, profile, loading, error, signInWithGoogle, signInWithGoogleIdToken, signOut, clearError }),
    [user, session, profile, loading, error, signInWithGoogle, signInWithGoogleIdToken, signOut, clearError],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}
