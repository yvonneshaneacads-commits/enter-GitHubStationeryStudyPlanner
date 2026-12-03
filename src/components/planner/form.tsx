"use client";

import type { ReactNode } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export const inputCls =
  "w-full rounded-xl border border-trim/40 bg-paper px-3 py-2 text-sm text-ink shadow-inner outline-none transition placeholder:text-ink-soft/60 focus:border-trim-deep focus:ring-2 focus:ring-trim/30";

export const tinyInputCls =
  "w-full rounded-lg border border-trim/30 bg-paper/70 px-2 py-1 text-xs text-ink outline-none transition placeholder:text-ink-soft/60 focus:border-trim-deep focus:bg-paper focus:ring-2 focus:ring-trim/25";

export const primaryBtn =
  "inline-flex items-center justify-center gap-1.5 rounded-full border border-trim-deep/60 bg-trim px-3.5 py-1.5 text-xs font-semibold text-[#3b2c20] shadow-sm transition hover:bg-trim-deep hover:text-paper disabled:cursor-not-allowed disabled:opacity-50";

export const softBtn =
  "inline-flex items-center justify-center gap-1.5 rounded-full border border-trim/45 bg-paper/85 px-3 py-1.5 text-xs font-semibold text-ink-soft transition hover:border-trim/70 hover:bg-butter/40 hover:text-ink disabled:cursor-not-allowed disabled:opacity-50";

export const dangerBtn =
  "inline-flex items-center justify-center gap-1.5 rounded-full border border-[#e0a5a0] bg-strawberry/45 px-3 py-1.5 text-xs font-semibold text-[#7c3330] transition hover:bg-strawberry/70";

export function Field({
  label,
  hint,
  children,
  className,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-1 block text-[11px] font-bold uppercase tracking-[0.12em] text-ink-soft">{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-[10px] text-ink-soft">{hint}</span> : null}
    </label>
  );
}

export function FormDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  wide = false,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          "max-h-[88vh] gap-0 overflow-y-auto scroll-thin rounded-2xl border border-trim/40 bg-paper p-0 text-ink shadow-book sm:max-w-lg",
          wide && "sm:max-w-2xl",
        )}
      >
        <DialogHeader className="border-b border-trim/25 bg-paper-deep/60 px-5 py-4 pr-12">
          <DialogTitle className="font-display text-lg text-ink">{title}</DialogTitle>
          {description ? <DialogDescription className="text-xs text-ink-soft">{description}</DialogDescription> : null}
        </DialogHeader>
        <div className="space-y-3 px-5 py-4">{children}</div>
        {footer ? <div className="flex flex-wrap items-center justify-end gap-2 border-t border-trim/25 bg-paper-deep/40 px-5 py-3">{footer}</div> : null}
      </DialogContent>
    </Dialog>
  );
}

export function InlineError({ children }: { children: ReactNode }) {
  return <p className="rounded-lg border border-[#e0a5a0] bg-strawberry/30 px-2.5 py-1.5 text-[11px] font-medium text-[#7c3330]">{children}</p>;
}
