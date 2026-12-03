import type { Deliverable } from "./types.ts";

export interface GradeItem {
  id: string;
  title: string;
  weight: number;
  score?: number;
  due: string;
  category?: string;
}

export interface GradeSummary {
  gradedWeight: number;
  remainingWeight: number;
  earnedPoints: number;
  currentPercent: number | null;
  letter: string | null;
  remainingItems: GradeItem[];
  totalWeight: number;
}

export function letterFor(percent: number): string {
  if (percent >= 97) return "A+";
  if (percent >= 93) return "A";
  if (percent >= 90) return "A-";
  if (percent >= 87) return "B+";
  if (percent >= 83) return "B";
  if (percent >= 80) return "B-";
  if (percent >= 77) return "C+";
  if (percent >= 73) return "C";
  if (percent >= 70) return "C-";
  if (percent >= 67) return "D+";
  if (percent >= 63) return "D";
  if (percent >= 60) return "D-";
  return "F";
}

export function gradeSummary(deliverables: Deliverable[]): GradeSummary {
  const graded = deliverables.filter((item) => typeof item.score === "number");
  const remaining = deliverables.filter((item) => typeof item.score !== "number");
  const gradedWeight = graded.reduce((total, item) => total + item.weight, 0);
  const earnedPoints = graded.reduce((total, item) => total + ((item.score ?? 0) * item.weight) / 100, 0);
  const remainingWeight = remaining.reduce((total, item) => total + item.weight, 0);
  const totalWeight = gradedWeight + remainingWeight;
  const currentPercent = gradedWeight > 0 ? (earnedPoints / gradedWeight) * 100 : null;
  return {
    gradedWeight,
    remainingWeight,
    earnedPoints,
    currentPercent,
    letter: currentPercent === null ? null : letterFor(currentPercent),
    remainingItems: remaining.map((item) => ({
      id: item.id,
      title: item.title,
      weight: item.weight,
      score: item.score,
      due: item.due,
      category: item.category,
    })),
    totalWeight,
  };
}

export interface WhatIfResult {
  target: number;
  requiredPercent: number | null;
  possible: boolean;
  message: string;
  currentPercent: number | null;
  finalIfTarget: number | null;
}

/** Average score needed on every ungraded item to land on `target`. */
export function whatIf(deliverables: Deliverable[], target: number): WhatIfResult {
  const summary = gradeSummary(deliverables);
  if (summary.remainingWeight <= 0) {
    const current = summary.currentPercent;
    return {
      target,
      requiredPercent: null,
      possible: current !== null && current >= target,
      message:
        current === null
          ? "Add scores to see your standing."
          : `Every item is graded. Final grade ${current.toFixed(1)}%.`,
      currentPercent: current,
      finalIfTarget: current,
    };
  }
  const required = ((target - summary.earnedPoints) * 100) / summary.remainingWeight;
  const possible = required <= 100;
  const impossibleFloor = summary.earnedPoints;
  const message = !possible
    ? `Not reachable: even 100% on the remaining ${summary.remainingWeight}% tops out at ${(impossibleFloor + summary.remainingWeight).toFixed(1)}%.`
    : required <= 0
      ? `Already locked in — you can score 0% on the remaining work and still finish at ${target}%.`
      : `Score about ${required.toFixed(1)}% on each remaining ${summary.remainingWeight}% of work to finish at ${target}%.`;
  return {
    target,
    requiredPercent: Math.max(0, required),
    possible,
    message,
    currentPercent: summary.currentPercent,
    finalIfTarget: target,
  };
}

export function pointNeed(item: { score?: number }, remainingWeight: number, earnedPoints: number, target: number): number | null {
  if (remainingWeight <= 0 || typeof item.score === "number") return null;
  const required = ((target - earnedPoints) * 100) / remainingWeight;
  return Math.min(100, Math.max(0, required));
}
