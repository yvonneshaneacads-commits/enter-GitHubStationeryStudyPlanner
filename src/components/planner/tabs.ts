import {
  CalendarDays,
  GraduationCap,
  LayoutGrid,
  NotebookPen,
  Sparkles,
  Target,
  type LucideIcon,
} from "lucide-react";
import type { TabId } from "@/lib/planner/types";

export const TABS: { id: TabId; label: string; short: string; icon: LucideIcon }[] = [
  { id: "monthly", label: "Monthly", short: "Month", icon: CalendarDays },
  { id: "weekly", label: "Weekly", short: "Week", icon: NotebookPen },
  { id: "syllabus", label: "Syllabus", short: "Syllabus", icon: GraduationCap },
  { id: "hub", label: "Hub", short: "Hub", icon: LayoutGrid },
  { id: "goals", label: "Goals", short: "Goals", icon: Target },
  { id: "stickers", label: "Stickers", short: "Stickers", icon: Sparkles },
];

export const TAB_IDS = TABS.map((tab) => tab.id);

export function tabFromHash(hash: string): TabId {
  const value = hash.replace(/^#\/?/, "");
  return TAB_IDS.find((id) => id === value) ?? "monthly";
}
