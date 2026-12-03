"use client";

import type { ReactNode } from "react";
import {
  BookOpen,
  Circle,
  FileText,
  Github,
  GraduationCap,
  HardDrive,
  Layers,
  Link2,
  type LucideIcon,
  NotebookPen,
  Rocket,
  School,
  Star,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { PaperStyle, Pastel, Platform, StickerKind } from "@/lib/planner/types";

export const ACCENTS: Record<Pastel, { label: string; swatch: string; soft: string; chip: string; strip: string; hex: string }> = {
  butter: {
    label: "Butter",
    swatch: "bg-butter",
    soft: "bg-butter/45",
    chip: "border-[#e4c878] bg-butter/60 text-[#6b5218]",
    strip: "bg-butter",
    hex: "#F7E3A1",
  },
  matcha: {
    label: "Matcha",
    swatch: "bg-matcha",
    soft: "bg-matcha/45",
    chip: "border-[#a8c184] bg-matcha/60 text-[#43582a]",
    strip: "bg-matcha",
    hex: "#CFE0B8",
  },
  strawberry: {
    label: "Strawberry",
    swatch: "bg-strawberry",
    soft: "bg-strawberry/45",
    chip: "border-[#e9a6a1] bg-strawberry/60 text-[#7c3330]",
    strip: "bg-strawberry",
    hex: "#F6C7C4",
  },
  sky: {
    label: "Sky",
    swatch: "bg-sky",
    soft: "bg-sky/45",
    chip: "border-[#9dc4e4] bg-sky/60 text-[#28536f]",
    strip: "bg-sky",
    hex: "#C7DEF2",
  },
  lavender: {
    label: "Lavender",
    swatch: "bg-lavender",
    soft: "bg-lavender/45",
    chip: "border-[#b9a9df] bg-lavender/60 text-[#463563]",
    strip: "bg-lavender",
    hex: "#DCD3F0",
  },
};

export const PASTELS: Pastel[] = ["butter", "matcha", "strawberry", "sky", "lavender"];

export const PAPER_LABELS: Record<PaperStyle, string> = {
  grid: "5mm grid",
  dot: "Dot grid",
  lined: "Lined",
  blank: "Blank",
};

export const PAPER_CLASS: Record<PaperStyle, string> = {
  grid: "paper-grid",
  dot: "paper-dot",
  lined: "paper-lined",
  blank: "",
};

export const PLATFORM_META: Record<Platform, { label: string; icon: LucideIcon }> = {
  notion: { label: "Notion", icon: NotebookPen },
  coursera: { label: "Coursera", icon: GraduationCap },
  lms: { label: "Camu / LMS", icon: School },
  github: { label: "GitHub", icon: Github },
  app: { label: "Live app", icon: Rocket },
  remnote: { label: "RemNote", icon: Layers },
  drive: { label: "Drive", icon: HardDrive },
  custom: { label: "Link", icon: Link2 },
};

export const TONE_STYLES: Record<string, { chip: string; dot: string }> = {
  green: { chip: "border-[#a8c184] bg-matcha/55 text-[#3d5226]", dot: "bg-[#7aa34a]" },
  yellow: { chip: "border-[#e4c878] bg-butter/60 text-[#6b5218]", dot: "bg-[#d9a931]" },
  red: { chip: "border-[#e9a6a1] bg-strawberry/60 text-[#7c3330]", dot: "bg-[#cf5a52]" },
  done: { chip: "border-trim/40 bg-paper-deep text-ink-soft", dot: "bg-trim" },
};

export function Page({
  children,
  className,
  paper = "grid",
  decor,
}: {
  children: ReactNode;
  className?: string;
  paper?: PaperStyle;
  decor?: "left" | "right" | "single";
}) {
  return (
    <div
      className={cn(
        "paper-sheet relative flex min-h-0 flex-col overflow-hidden",
        PAPER_CLASS[paper],
        decor === "left" && "rounded-l-[18px]",
        decor === "right" && "rounded-r-[18px]",
        decor === "single" && "rounded-[18px]",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function SectionTitle({
  icon: Icon,
  children,
  action,
  className,
}: {
  icon?: LucideIcon;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-center justify-between gap-2", className)}>
      <h3 className="flex items-center gap-1.5 font-display text-[13px] font-semibold uppercase tracking-[0.14em] text-ink-soft">
        {Icon ? <Icon className="h-3.5 w-3.5 text-trim-deep" aria-hidden /> : null}
        {children}
      </h3>
      {action}
    </div>
  );
}

export function HandTitle({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn("font-hand text-[26px] leading-none text-ink", className)}>{children}</p>;
}

export function ProgressBar({
  value,
  accent = "matcha",
  className,
}: {
  value: number;
  accent?: Pastel;
  className?: string;
}) {
  return (
    <div className={cn("h-1.5 w-full overflow-hidden rounded-full bg-trim/20", className)} role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}>
      <div className={cn("h-full rounded-full transition-[width]", ACCENTS[accent].strip)} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  );
}

export function StatusDot({ tone }: { tone: string }) {
  return <span className={cn("inline-block h-2 w-2 rounded-full", TONE_STYLES[tone]?.dot ?? "bg-trim")} aria-hidden />;
}

export function ToneChip({ tone, children, className }: { tone: string; children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold", TONE_STYLES[tone]?.chip ?? TONE_STYLES.done.chip, className)}>
      <StatusDot tone={tone} />
      {children}
    </span>
  );
}

export function SoftChip({
  children,
  className,
  as = "span",
}: {
  children: ReactNode;
  className?: string;
  as?: "span" | "div";
}) {
  const Component = as;
  return (
    <Component className={cn("inline-flex items-center gap-1 rounded-full border border-trim/35 bg-paper/80 px-2.5 py-0.5 text-[11px] font-medium text-ink-soft", className)}>
      {children}
    </Component>
  );
}

export function EmptyNote({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("rounded-xl border border-dashed border-trim/45 bg-paper/60 p-4 text-center text-xs text-ink-soft", className)}>
      {children}
    </div>
  );
}

export function Divider({ className }: { className?: string }) {
  return <div className={cn("h-px w-full bg-gradient-to-r from-transparent via-trim/40 to-transparent", className)} aria-hidden />;
}

export function AccentPicker({
  value,
  onChange,
  size = "md",
  label = "Accent colour",
}: {
  value: Pastel;
  onChange: (value: Pastel) => void;
  size?: "sm" | "md";
  label?: string;
}) {
  return (
    <div className="flex items-center gap-1.5" role="group" aria-label={label}>
      {PASTELS.map((accent) => (
        <button
          key={accent}
          type="button"
          aria-label={`${ACCENTS[accent].label} accent`}
          aria-pressed={value === accent}
          onClick={() => onChange(accent)}
          className={cn(
            "rounded-full border transition",
            size === "sm" ? "h-4 w-4" : "h-6 w-6",
            ACCENTS[accent].swatch,
            value === accent ? "border-ink/70 ring-2 ring-ink/20" : "border-white/70 hover:border-ink/40",
          )}
        />
      ))}
    </div>
  );
}

export function StickerArt({ kind, className }: { kind: StickerKind; className?: string }) {
  const stroke = "#a67e56";
  switch (kind) {
    case "star":
      return (
        <svg viewBox="0 0 100 100" className={className} aria-hidden>
          <path d="M50 8 62 36 92 38 69 58 76 88 50 71 24 88 31 58 8 38 38 36Z" fill="#F7E3A1" stroke={stroke} strokeWidth="4" strokeLinejoin="round" />
          <circle cx="43" cy="52" r="2.6" fill="#5C4938" />
          <circle cx="57" cy="52" r="2.6" fill="#5C4938" />
          <path d="M45 60c3 3 7 3 10 0" fill="none" stroke="#5C4938" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
    case "clover":
      return (
        <svg viewBox="0 0 100 100" className={className} aria-hidden>
          <path d="M50 52V88" stroke="#7a9a52" strokeWidth="5" strokeLinecap="round" />
          <g fill="#CFE0B8" stroke={stroke} strokeWidth="4">
            <ellipse cx="35" cy="35" rx="17" ry="15" transform="rotate(-20 35 35)" />
            <ellipse cx="65" cy="35" rx="17" ry="15" transform="rotate(20 65 35)" />
            <ellipse cx="35" cy="60" rx="17" ry="15" transform="rotate(20 35 60)" />
            <ellipse cx="65" cy="60" rx="17" ry="15" transform="rotate(-20 65 60)" />
          </g>
          <circle cx="50" cy="48" r="4" fill="#7a9a52" />
        </svg>
      );
    case "pudding":
      return (
        <svg viewBox="0 0 100 100" className={className} aria-hidden>
          <path d="M20 42h60l-8 44H28Z" fill="#F7E3A1" stroke={stroke} strokeWidth="4" strokeLinejoin="round" />
          <path d="M20 42c0-8 13-13 30-13s30 5 30 13-13 10-30 10S20 50 20 42Z" fill="#C69C72" stroke={stroke} strokeWidth="4" />
          <ellipse cx="50" cy="77" rx="16" ry="4" fill="#F6C7C4" opacity="0.75" />
          <circle cx="43" cy="58" r="2.6" fill="#5C4938" />
          <circle cx="57" cy="58" r="2.6" fill="#5C4938" />
          <path d="M45 66c3 3 7 3 10 0" fill="none" stroke="#5C4938" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M50 27c0-8 7-10 12-11" fill="none" stroke="#7a9a52" strokeWidth="3" strokeLinecap="round" />
          <circle cx="63" cy="15" r="6" fill="#F6C7C4" stroke={stroke} strokeWidth="3" />
        </svg>
      );
    case "bubble":
      return (
        <svg viewBox="0 0 100 100" className={className} aria-hidden>
          <path d="M12 20h76v46H46L28 84V66H12Z" fill="#FDFBF7" stroke={stroke} strokeWidth="4" strokeLinejoin="round" />
          <path d="M28 38h44M28 50h30" stroke="#C69C72" strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      );
    case "heart":
      return (
        <svg viewBox="0 0 100 100" className={className} aria-hidden>
          <path d="M50 84C24 66 12 52 12 38a20 20 0 0 1 38-9 20 20 0 0 1 38 9c0 14-12 28-38 46Z" fill="#F6C7C4" stroke={stroke} strokeWidth="4" />
          <circle cx="40" cy="40" r="2.4" fill="#7c3330" />
          <circle cx="58" cy="40" r="2.4" fill="#7c3330" />
        </svg>
      );
    case "flower":
      return (
        <svg viewBox="0 0 100 100" className={className} aria-hidden>
          <g fill="#DCD3F0" stroke={stroke} strokeWidth="4">
            <circle cx="50" cy="26" r="14" />
            <circle cx="74" cy="44" r="14" />
            <circle cx="65" cy="72" r="14" />
            <circle cx="35" cy="72" r="14" />
            <circle cx="26" cy="44" r="14" />
          </g>
          <circle cx="50" cy="50" r="13" fill="#F7E3A1" stroke={stroke} strokeWidth="4" />
          <circle cx="45" cy="48" r="2" fill="#5C4938" />
          <circle cx="55" cy="48" r="2" fill="#5C4938" />
        </svg>
      );
    case "bear":
      return (
        <svg viewBox="0 0 100 100" className={className} aria-hidden>
          <g fill="#F3D9B6" stroke={stroke} strokeWidth="4">
            <circle cx="26" cy="28" r="11" />
            <circle cx="74" cy="28" r="11" />
            <circle cx="50" cy="52" r="30" />
          </g>
          <circle cx="40" cy="48" r="2.8" fill="#5C4938" />
          <circle cx="60" cy="48" r="2.8" fill="#5C4938" />
          <ellipse cx="50" cy="60" rx="8" ry="6" fill="#FDFBF7" stroke={stroke} strokeWidth="2.5" />
          <path d="M46 60h8M50 60v4" stroke="#5C4938" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case "cloud":
      return (
        <svg viewBox="0 0 100 100" className={className} aria-hidden>
          <path d="M26 72a16 16 0 0 1 2-32 20 20 0 0 1 38-6 15 15 0 0 1 12 38Z" fill="#C7DEF2" stroke={stroke} strokeWidth="4" strokeLinejoin="round" />
          <circle cx="44" cy="58" r="2.4" fill="#28536f" />
          <circle cx="60" cy="58" r="2.4" fill="#28536f" />
        </svg>
      );
    default:
      return <Star className={className} aria-hidden />;
  }
}

export function StickerSwatch({ kind, className }: { kind: StickerKind; className?: string }) {
  return <StickerArt kind={kind} className={cn("h-10 w-10", className)} />;
}

export const STICKER_KINDS: StickerKind[] = ["star", "clover", "pudding", "bubble", "heart", "flower", "bear", "cloud"];

export function PlatformBadge({ platform }: { platform: Platform }) {
  const meta = PLATFORM_META[platform];
  const Icon = meta.icon;
  return (
    <span className="inline-flex items-center gap-1 text-[11px] text-ink-soft">
      <Icon className="h-3 w-3" aria-hidden />
      {meta.label}
    </span>
  );
}

export function BookMark({ className }: { className?: string }) {
  return <BookOpen className={className} aria-hidden />;
}

export function PrettyCheckbox({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition before:absolute before:-inset-2.5 before:content-['']",
        checked ? "border-trim-deep bg-trim/70" : "border-trim/60 bg-paper hover:border-trim-deep",
      )}
    >
      {checked ? (
        <svg viewBox="0 0 20 20" className="h-3 w-3" aria-hidden>
          <path d="M4 10.5 8 14.5 16 5.5" fill="none" stroke="#5C4938" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ) : (
        <Circle className="h-1 w-1 text-trim" aria-hidden />
      )}
    </button>
  );
}

export function MiniIconButton({
  children,
  onClick,
  label,
  className,
}: {
  children: ReactNode;
  onClick: () => void;
  label: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex h-8 w-8 items-center justify-center rounded-full border border-trim/40 bg-paper/85 text-ink-soft transition hover:border-trim/70 hover:bg-butter/40 hover:text-ink",
        className,
      )}
    >
      {children}
    </button>
  );
}

export function FileChip({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-trim/30 bg-paper/70 px-1.5 py-0.5 text-[10px] font-medium text-ink-soft">
      <FileText className="h-3 w-3" aria-hidden />
      {label}
    </span>
  );
}
