"use client";

import { useEffect, useState } from "react";
import { CalendarDays, KeyRound, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";
import { FormDialog, softBtn } from "./form";
import { AccountPanel } from "./account-panel";
import { VaultPanel } from "./vault-panel";
import { CalendarPanel } from "./calendar-panel";

export type CloudTab = "account" | "vault" | "calendar";

const TABS: { id: CloudTab; label: string; icon: typeof UserRound }[] = [
  { id: "account", label: "Account", icon: UserRound },
  { id: "vault", label: "Password bank", icon: KeyRound },
  { id: "calendar", label: "Google Calendar", icon: CalendarDays },
];

export function CloudDialog({
  open,
  onOpenChange,
  initialTab = "account",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialTab?: CloudTab;
}) {
  const [tab, setTab] = useState<CloudTab>(initialTab);

  useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Your planner cloud"
      description="Sync, your encrypted password bank, and Google Calendar in one place."
      wide
      footer={<button type="button" className={softBtn} onClick={() => onOpenChange(false)}>Close</button>}
    >
      <div role="tablist" aria-label="Cloud sections" className="flex flex-wrap gap-1 rounded-xl border border-trim/30 bg-paper-deep/50 p-1">
        {TABS.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={`cloud-tab-${item.id}`}
              aria-selected={active}
              aria-controls={`cloud-panel-${item.id}`}
              onClick={() => setTab(item.id)}
              className={cn(
                "inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition",
                active ? "bg-paper text-ink shadow-sm" : "text-ink-soft hover:bg-paper/60",
              )}
            >
              <Icon className={cn("h-3.5 w-3.5", active ? "text-trim-deep" : "text-ink-soft")} aria-hidden />
              {item.label}
            </button>
          );
        })}
      </div>

      <div role="tabpanel" id={`cloud-panel-${tab}`} aria-labelledby={`cloud-tab-${tab}`} className="min-h-[220px]">
        {tab === "account" ? <AccountPanel onOpenVault={() => setTab("vault")} onOpenCalendar={() => setTab("calendar")} /> : null}
        {tab === "vault" ? <VaultPanel /> : null}
        {tab === "calendar" ? <CalendarPanel /> : null}
      </div>
    </FormDialog>
  );
}
