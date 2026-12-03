"use client";

import { useEffect, useRef, useState } from "react";
import { Cloud, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/cloud/auth";
import { GOOGLE_CLIENT_ID, loadGoogleIdentity } from "@/lib/cloud/google-identity";
import { primaryBtn } from "./form";

/**
 * Google sign-in through Google Identity Services.
 *
 * The ID-token flow needs no redirect back to the app, so it works on any
 * address the app is served from — including GitHub Pages, where the OAuth
 * redirect address is not on the backend's allow list. The redirect flow stays
 * as a fallback if Google's widget cannot load.
 */
export function GoogleSignInButton({ className }: { className?: string }) {
  const { signInWithGoogle, signInWithGoogleIdToken, clearError } = useAuth();
  const holder = useRef<HTMLDivElement | null>(null);
  const [phase, setPhase] = useState<"loading" | "ready" | "fallback">("loading");

  useEffect(() => {
    let cancelled = false;
    const target = holder.current;
    if (!target) return;

    loadGoogleIdentity()
      .then(() => {
        if (cancelled || !target || !window.google?.accounts?.id) return;
        const width = Math.min(400, Math.max(220, Math.round(target.clientWidth || 280)));
        window.google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: (response) => {
            if (!response.credential) return;
            clearError();
            void signInWithGoogleIdToken(response.credential);
          },
          auto_select: false,
          cancel_on_tap_outside: true,
          ux_mode: "popup",
        });
        window.google.accounts.id.renderButton(target, {
          type: "standard",
          theme: "outline",
          size: "large",
          text: "continue_with",
          shape: "pill",
          logo_alignment: "left",
          width,
        });
        setPhase("ready");
      })
      .catch(() => {
        if (!cancelled) setPhase("fallback");
      });

    return () => {
      cancelled = true;
    };
  }, [clearError, signInWithGoogleIdToken]);

  if (phase === "fallback") {
    return (
      <div className={cn("text-center", className)}>
        <button type="button" className={primaryBtn} onClick={() => void signInWithGoogle()}>
          <Cloud className="h-3.5 w-3.5" aria-hidden /> Continue with Google
        </button>
      </div>
    );
  }

  return (
    <div className={cn("text-center", className)}>
      <div className="relative flex min-h-10 items-center justify-center">
        <div ref={holder} className="flex w-full justify-center" />
        {phase === "loading" ? (
          <span className="absolute inset-0 flex items-center justify-center gap-1.5 text-[11px] text-ink-soft">
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> Loading Google sign-in…
          </span>
        ) : null}
      </div>
    </div>
  );
}
