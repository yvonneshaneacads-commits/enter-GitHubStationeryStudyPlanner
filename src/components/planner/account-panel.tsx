"use client";

import { Cloud, CloudOff, Loader2, LogOut, ShieldCheck, RefreshCw, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/cloud/auth";
import { usePlanner } from "@/lib/planner/store";
import { StickerArt } from "./ui";
import { InlineError, primaryBtn, softBtn } from "./form";

function summary(data: { courses: unknown[]; cards: unknown[]; deliverables: unknown[] }) {
  return `${data.courses.length} courses · ${data.cards.length} cards · ${data.deliverables.length} deliverables`;
}

export function AccountPanel({ onOpenVault, onOpenCalendar }: { onOpenVault: () => void; onOpenCalendar: () => void }) {
  const { user, profile, loading, error, signInWithGoogle, signOut, clearError } = useAuth();
  const { data, cloud, syncNow, resolveCloudConflict } = usePlanner();

  if (loading) {
    return (
      <div className="grid min-h-[220px] place-items-center text-center">
        <div>
          <Loader2 className="mx-auto h-6 w-6 animate-spin text-trim-deep" aria-hidden />
          <p className="mt-2 text-[11px] text-ink-soft">Checking your Google session…</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="space-y-4">
        <div className="rounded-2xl border border-trim/35 bg-paper-deep/45 p-5 text-center">
          <StickerArt kind="pudding" className="mx-auto h-16 w-16" />
          <p className="mt-2 font-display text-lg text-ink">Keep your planner in sync</p>
          <p className="mx-auto mt-1 max-w-md text-[11px] leading-relaxed text-ink-soft">
            Sign in with Google to sync your notebook, encrypted password bank and Google Calendar across your devices. Your
            planner still works on this device without an account.
          </p>
          <button type="button" className={primaryBtn + " mx-auto mt-3"} onClick={() => void signInWithGoogle()}>
            <Cloud className="h-3.5 w-3.5" aria-hidden /> Continue with Google
          </button>
        </div>

        <ul className="space-y-2">
          {[
            ["Notebook sync", "Courses, spreads, cards, goals and stickers follow you to another device."],
            ["Encrypted password bank", "A passphrase you set unlocks entries; only ciphertext is stored in Enter Cloud."],
            ["Google Calendar", "Read your calendars here and send planner deadlines and manual study blocks back."],
          ].map(([title, body]) => (
            <li key={title} className="flex gap-2 rounded-xl border border-trim/30 bg-paper/80 p-2.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-trim-deep" aria-hidden />
              <div>
                <p className="text-[11px] font-semibold text-ink">{title}</p>
                <p className="text-[10px] leading-relaxed text-ink-soft">{body}</p>
              </div>
            </li>
          ))}
        </ul>

        {error ? <InlineError>{error}</InlineError> : null}
        <p className="text-[10px] leading-relaxed text-ink-soft">
          Guest mode keeps everything in this browser. The GitHub Pages build remains usable without signing in; Cloud features need
          the Enter-hosted app to complete Google sign-in.
        </p>
      </div>
    );
  }

  const statusLabel =
    cloud.status === "saving"
      ? "Saving to your account…"
      : cloud.status === "loading"
        ? "Checking your cloud copy…"
        : cloud.status === "conflict"
          ? "Two copies need a decision"
          : cloud.status === "error"
            ? "Sync needs attention"
            : cloud.status === "synced"
              ? "Synced"
              : "Signed in";

  const avatar = typeof user.user_metadata?.avatar_url === "string" ? user.user_metadata.avatar_url : null;
  const displayName =
    (typeof user.user_metadata?.full_name === "string" && user.user_metadata.full_name) ||
    profile?.displayName ||
    user.email ||
    "Google account";

  return (
    <div className="space-y-3">
      <div className="rounded-2xl border border-trim/35 bg-paper-deep/45 p-3">
        <div className="flex items-start gap-3">
          {avatar ? (
            <img src={avatar} alt="" className="h-11 w-11 rounded-full border border-trim/40 object-cover" referrerPolicy="no-referrer" />
          ) : (
            <span className="grid h-11 w-11 place-items-center rounded-full border border-trim/40 bg-paper text-trim-deep">
              <Cloud className="h-5 w-5" aria-hidden />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-base text-ink">{displayName}</p>
            <p className="truncate text-[10px] text-ink-soft">{user.email}</p>
            <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px]">
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 font-semibold",
                  cloud.status === "error" || cloud.status === "conflict"
                    ? "border-[#e0a5a0] bg-strawberry/40 text-[#7c3330]"
                    : "border-[#a8c184] bg-matcha/45 text-[#3d5226]",
                )}
              >
                {cloud.status === "saving" || cloud.status === "loading" ? (
                  <Loader2 className="h-2.5 w-2.5 animate-spin" aria-hidden />
                ) : (
                  <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
                )}
                {statusLabel}
              </span>
              <span className="rounded-full border border-trim/35 bg-paper px-1.5 py-0.5 font-semibold text-ink-soft">
                {profile?.role === "owner" ? "Owner" : profile?.role === "member" ? "Member" : "Profile setting up"}
              </span>
            </p>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          <button type="button" className={softBtn} onClick={() => void syncNow()}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden /> Sync now
          </button>
          <button type="button" className={softBtn} onClick={onOpenVault}>
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden /> Password bank
          </button>
          <button type="button" className={softBtn} onClick={onOpenCalendar}>
            <Cloud className="h-3.5 w-3.5" aria-hidden /> Google Calendar
          </button>
          <button
            type="button"
            className={softBtn + " ml-auto"}
            onClick={() => {
              void signOut();
            }}
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden /> Sign out
          </button>
        </div>
        <p className="mt-2 text-[10px] leading-relaxed text-ink-soft">
          {cloud.lastSyncedAt
            ? `Last synced ${new Date(cloud.lastSyncedAt).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}.`
            : "No sync yet."}{" "}
          Signed-out data stays on this device until another account signs in.
        </p>
      </div>

      {cloud.error ? <InlineError>{cloud.error}</InlineError> : null}

      {cloud.conflict && data ? (
        <div className="rounded-2xl border border-[#e4c878] bg-butter/35 p-3">
          <p className="flex items-center gap-1.5 text-xs font-bold text-[#6b5218]">
            <TriangleAlert className="h-4 w-4" aria-hidden /> Choose which planner copy to keep
          </p>
          <p className="mt-1 text-[10px] leading-relaxed text-[#6b5218]">
            This device and your account both changed since the last sync. Keeping one replaces the other; export a backup first if
            you are unsure.
          </p>
          <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
            <div className="rounded-xl border border-trim/35 bg-paper/80 p-2">
              <p className="text-[10px] font-bold uppercase tracking-wide text-ink-soft">This device</p>
              <p className="text-[10px] text-ink">{summary(data)}</p>
            </div>
            <div className="rounded-xl border border-trim/35 bg-paper/80 p-2">
              <p className="text-[10px] font-bold uppercase tracking-wide text-ink-soft">Your account copy</p>
              <p className="text-[10px] text-ink">{summary(cloud.conflict.remote)}</p>
            </div>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <button type="button" className={primaryBtn} onClick={() => resolveCloudConflict("cloud")}>
              Keep the account copy
            </button>
            <button type="button" className={softBtn} onClick={() => resolveCloudConflict("local")}>
              Keep this device and overwrite the account
            </button>
          </div>
        </div>
      ) : null}

      {error ? (
        <div className="flex items-start gap-2 rounded-xl border border-[#e0a5a0] bg-strawberry/40 p-2 text-[11px] text-[#7c3330]">
          <CloudOff className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <p className="flex-1">{error}</p>
          <button type="button" className="font-semibold underline decoration-dotted" onClick={clearError}>Dismiss</button>
        </div>
      ) : null}

      <div className="rounded-xl border border-trim/30 bg-paper/70 p-2.5 text-[10px] leading-relaxed text-ink-soft">
        <p className="font-semibold text-ink">What is stored in your account</p>
        <p>
          Your planner document, encrypted vault ciphertext, calendar preferences and links to events this planner created. Rows are
          protected per user in Enter Cloud. The password bank passphrase is never sent to the server. Google Calendar access is
          limited to the owner account and uses the workspace connection, not a browser token.
        </p>
      </div>
    </div>
  );
}
