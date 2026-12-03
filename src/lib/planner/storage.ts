import { emptyData, seedData } from "./seed.ts";
import type { CardFrame, PaperStyle, Pastel, PlannerData, Platform } from "./types.ts";

export const STORAGE_KEY = "pudding-planner:v1";
export const SAMPLE_REFERENCE_KEY = "pudding-planner:sample-reference:v1";

const PASTELS: Pastel[] = ["butter", "matcha", "strawberry", "sky", "lavender"];
const PAPERS: PaperStyle[] = ["grid", "dot", "lined", "blank"];
const FRAMES: CardFrame[] = ["polaroid", "phone", "sticky", "washi", "clean"];
const PLATFORMS: Platform[] = ["notion", "coursera", "lms", "github", "app", "remnote", "drive", "custom"];

const asPastel = (value: unknown): Pastel => (PASTELS.includes(value as Pastel) ? (value as Pastel) : "matcha");
const asPaper = (value: unknown): PaperStyle => (PAPERS.includes(value as PaperStyle) ? (value as PaperStyle) : "grid");

/** Coerces unknown enum values from a hand-edited backup into known ones. */
function sanitise(data: PlannerData): PlannerData {
  return {
    ...data,
    courses: data.courses.map((course) => ({
      ...course,
      accent: asPastel(course.accent),
      kind: course.kind === "exam" ? "exam" : "project",
    })),
    groups: data.groups.map((group) => ({ ...group, color: asPastel(group.color) })),
    statuses: data.statuses.map((status) => ({ ...status, color: asPastel(status.color) })),
    goals: data.goals.map((goal) => ({ ...goal, accent: asPastel(goal.accent) })),
    accomplishments: (Array.isArray(data.accomplishments) ? data.accomplishments : [])
      .filter(
        (entry) =>
          entry &&
          typeof entry.date === "string" &&
          typeof entry.text === "string" &&
          typeof entry.sourceId === "string",
      )
      .map((entry) => ({
        ...entry,
        source: entry.source === "month" ? "month" : "day",
        createdAt: typeof entry.createdAt === "string" ? entry.createdAt : new Date().toISOString(),
      })),
    cards: data.cards.map((card) => ({
      ...card,
      frame: FRAMES.includes(card.frame) ? card.frame : "clean",
      links: (Array.isArray(card.links) ? card.links : []).map((link) => ({
        ...link,
        label: typeof link.label === "string" ? link.label : "",
        url: typeof link.url === "string" ? link.url : "",
        platform: PLATFORMS.includes(link.platform) ? link.platform : "custom",
      })),
    })),
    pages: Object.fromEntries(
      Object.entries(data.pages).map(([key, page]) => [
        key,
        {
          ...page,
          paper: page?.paper ? asPaper(page.paper) : undefined,
          stickers: Array.isArray(page?.stickers) ? page.stickers : [],
          photos: Array.isArray(page?.photos) ? page.photos : [],
        },
      ]),
    ),
    blocks: data.blocks.filter((block) => block && typeof block.date === "string" && typeof block.startMin === "number"),
    pins: data.pins.filter((pin) => pin && typeof pin.cardId === "string" && typeof pin.pageKey === "string"),
    settings: {
      ...data.settings,
      accent: asPastel(data.settings.accent),
      paper: asPaper(data.settings.paper),
      displayName: typeof data.settings.displayName === "string" ? data.settings.displayName : "my planner",
      availability: { ...emptyData().settings.availability, ...(data.settings.availability ?? {}) },
    },
  };
}

export function makeId(prefix: string): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
}

const ARRAY_FIELDS = ["courses", "topics", "deliverables", "blocks", "quizzes", "quizResults", "groups", "statuses", "cards", "goals", "pins"] as const;
const OBJECT_FIELDS = ["days", "months", "weeks", "pages"] as const;

export interface ImportValidation {
  ok: boolean;
  data?: PlannerData;
  error?: string;
}

/** Structural validation with readable errors; missing optional maps are filled in. */
export function validateImported(raw: unknown): ImportValidation {
  if (!raw || typeof raw !== "object") return { ok: false, error: "That file is not a planner backup." };
  const candidate = raw as Record<string, unknown>;
  if (candidate.version !== 1) {
    return { ok: false, error: "Unsupported backup version. Use a backup exported from this planner." };
  }
  for (const field of ARRAY_FIELDS) {
    const list = candidate[field];
    if (!Array.isArray(list)) return { ok: false, error: `Backup is missing its "${field}" list.` };
    const malformed = list.some(
      (item) => !item || typeof item !== "object" || typeof (item as { id?: unknown }).id !== "string",
    );
    if (malformed) return { ok: false, error: `Backup has an invalid entry in its "${field}" list.` };
  }
  const deliverables = candidate.deliverables as { due?: unknown; courseId?: unknown }[];
  if (deliverables.some((item) => typeof item.due !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(item.due) || typeof item.courseId !== "string")) {
    return { ok: false, error: "Backup has a deliverable with an invalid due date or course." };
  }
  for (const field of OBJECT_FIELDS) {
    const value = candidate[field];
    if (value === undefined) continue;
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      return { ok: false, error: `Backup has an invalid "${field}" section.` };
    }
  }
  if (!candidate.settings || typeof candidate.settings !== "object") {
    return { ok: false, error: "Backup is missing planner settings." };
  }
  const base = emptyData();
  const data: PlannerData = {
    ...base,
    ...(candidate as unknown as PlannerData),
    app: "pudding-planner",
    version: 1,
    completedBlocks:
      candidate.completedBlocks && typeof candidate.completedBlocks === "object" && !Array.isArray(candidate.completedBlocks)
        ? (candidate.completedBlocks as Record<string, boolean>)
        : {},
    days: { ...(candidate.days as PlannerData["days"]) },
    months: { ...(candidate.months as PlannerData["months"]) },
    weeks: { ...(candidate.weeks as PlannerData["weeks"]) },
    pages: { ...(candidate.pages as PlannerData["pages"]) },
    pins: candidate.pins as PlannerData["pins"],
    settings: { ...base.settings, ...(candidate.settings as PlannerData["settings"]) },
    updatedAt: new Date().toISOString(),
  };
  return { ok: true, data: sanitise(data) };
}

export function parseBackup(text: string): ImportValidation {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: "That file is not valid JSON." };
  }
  return validateImported(parsed);
}

export function exportJson(data: PlannerData): string {
  return JSON.stringify({ ...data, updatedAt: new Date().toISOString() }, null, 2);
}

export function loadLocal(): { data: PlannerData; fromStorage: boolean } {
  if (typeof window === "undefined") return { data: seedData(), fromStorage: false };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { data: seedData(), fromStorage: false };
    const validation = parseBackup(raw);
    if (validation.ok && validation.data) return { data: validation.data, fromStorage: true };
    return { data: seedData(), fromStorage: false };
  } catch {
    return { data: seedData(), fromStorage: false };
  }
}

export function saveLocal(data: PlannerData): { ok: boolean; error?: string } {
  if (typeof window === "undefined") return { ok: false };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return { ok: true };
  } catch (error) {
    const isQuota =
      error instanceof DOMException &&
      (error.name === "QuotaExceededError" || error.name === "NS_ERROR_DOM_QUOTA_REACHED");
    return {
      ok: false,
      error: isQuota
        ? "This browser's storage is full. Export a backup, then remove a large photo or sticker to keep saving."
        : "Could not save to this browser. Export a backup so your work is not lost.",
    };
  }
}

export function downloadJson(data: PlannerData): void {
  const blob = new Blob([exportJson(data)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  const stamp = new Date().toISOString().slice(0, 10);
  anchor.href = url;
  anchor.download = `pudding-planner-${stamp}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function clearLocal(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(STORAGE_KEY);
}

export interface SampleReference {
  savedAt: string;
  data: PlannerData;
}

export function saveSampleReference(data: PlannerData): { ok: boolean; error?: string } {
  if (typeof window === "undefined") return { ok: false, error: "This browser cannot store the sample reference." };
  try {
    window.localStorage.setItem(SAMPLE_REFERENCE_KEY, JSON.stringify({ savedAt: new Date().toISOString(), data }));
    return { ok: true };
  } catch (error) {
    const isQuota =
      error instanceof DOMException &&
      (error.name === "QuotaExceededError" || error.name === "NS_ERROR_DOM_QUOTA_REACHED");
    return {
      ok: false,
      error: isQuota
        ? "This browser is out of space, so the sample could not be kept. Export a backup, remove a large photo, and try again."
        : "The sample could not be saved on this device. Your current workspace was left unchanged.",
    };
  }
}

export function loadSampleReference(): SampleReference | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(SAMPLE_REFERENCE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { savedAt?: unknown; data?: unknown };
    if (typeof parsed?.savedAt !== "string" || !parsed.data) return null;
    const validation = validateImported(parsed.data);
    if (!validation.ok || !validation.data) return null;
    return { savedAt: parsed.savedAt, data: validation.data };
  } catch {
    return null;
  }
}

export function clearSampleReference(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(SAMPLE_REFERENCE_KEY);
  } catch {
    // A missing reference is harmless.
  }
}

export async function compressImage(file: File, maxSize = 900, quality = 0.82): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read that image."));
    reader.readAsDataURL(file);
  });
  if (!file.type.startsWith("image/")) return dataUrl;
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const element = new Image();
    element.onload = () => resolve(element);
    element.onerror = () => reject(new Error("Could not decode that image."));
    element.src = dataUrl;
  });
  const scale = Math.min(1, maxSize / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const context = canvas.getContext("2d");
  if (!context) return dataUrl;
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const keepAlpha = file.type === "image/png" || file.type === "image/webp";
  return canvas.toDataURL(keepAlpha ? "image/png" : "image/jpeg", quality);
}

export function newWorkspace(): PlannerData {
  const base = emptyData();
  return {
    ...base,
    groups: base.groups,
    statuses: base.statuses,
    settings: { ...base.settings, sample: false },
  };
}
