export type Pastel = "butter" | "matcha" | "strawberry" | "sky" | "lavender";
export type PaperStyle = "grid" | "dot" | "lined" | "blank";
export type CourseKind = "project" | "exam";
export type Platform =
  | "notion"
  | "coursera"
  | "lms"
  | "github"
  | "app"
  | "remnote"
  | "drive"
  | "custom";
export type CardFrame = "polaroid" | "phone" | "sticky" | "washi" | "clean";
export type TabId = "monthly" | "weekly" | "syllabus" | "hub" | "goals" | "stickers";
export type DayKey = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";
export type BlockKind = "study" | "remediation" | "class" | "quiz";
export type StickerKind =
  | "star"
  | "clover"
  | "pudding"
  | "bubble"
  | "heart"
  | "flower"
  | "bear"
  | "cloud";

export interface Course {
  id: string;
  name: string;
  code?: string;
  term?: string;
  kind: CourseKind;
  accent: Pastel;
  cardId?: string;
  createdAt: string;
}

export interface Topic {
  id: string;
  courseId: string;
  title: string;
  week: number;
  objectives: string[];
  prereqIds: string[];
  /** 0 = not started, 4 = reviewed. */
  stage: number;
  estHours: number;
  quizScore?: number;
  remediation?: boolean;
}

export interface Deliverable {
  id: string;
  courseId: string;
  title: string;
  category?: string;
  due: string;
  /** Percentage of the final grade. */
  weight: number;
  estHours: number;
  /** Achieved percentage, when graded. */
  score?: number;
  done: boolean;
}

export interface ManualBlock {
  id: string;
  courseId?: string;
  deliverableId?: string;
  topicId?: string;
  title: string;
  date: string;
  startMin: number;
  durationMin: number;
  kind: BlockKind;
}

export interface QuizQuestion {
  id: string;
  type: "cloze" | "match" | "week" | "depend" | "truefalse";
  prompt: string;
  options: string[];
  answer: string;
  explanation?: string;
}

export interface Quiz {
  id: string;
  courseId: string;
  topicId: string;
  title: string;
  questions: QuizQuestion[];
  scheduledFor: string;
}

export interface QuizResult {
  id: string;
  quizId: string;
  topicId: string;
  courseId: string;
  correct: number;
  total: number;
  takenAt: string;
}

export interface HubGroup {
  id: string;
  name: string;
  color: Pastel;
  order: number;
}

export interface StatusPill {
  id: string;
  name: string;
  color: Pastel;
  order: number;
}

export interface LinkItem {
  id: string;
  label: string;
  url: string;
  platform: Platform;
}

export interface HubCard {
  id: string;
  title: string;
  description?: string;
  groupId: string;
  statusId: string;
  links: LinkItem[];
  image?: string;
  frame: CardFrame;
  courseId?: string;
  order: number;
}

export interface Goal {
  id: string;
  title: string;
  note?: string;
  target: number;
  progress: number;
  accent: Pastel;
  due?: string;
  done: boolean;
}

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface MiniSlot {
  id: string;
  label: string;
  time: string;
}

export interface MonthNote {
  checklist: ChecklistItem[];
  miniSchedule: MiniSlot[];
  memo: string;
}

export interface WeekNote {
  notes: string;
}

export interface DayNote {
  notes: string;
  checklist: ChecklistItem[];
}

/** A checklist item that was ticked off, kept as a dated record of progress. */
export interface Accomplishment {
  id: string;
  /** ISO day the item was completed. */
  date: string;
  text: string;
  source: "month" | "day";
  /** The checklist item this came from, so un-ticking it removes the record. */
  sourceId: string;
  createdAt: string;
}

export interface Sticker {
  id: string;
  kind: StickerKind;
  x: number;
  y: number;
  size: number;
  rotation: number;
  z: number;
}

export interface Photo {
  id: string;
  src: string;
  x: number;
  y: number;
  size: number;
  rotation: number;
  z: number;
}

export interface PageDecor {
  paper?: PaperStyle;
  accent?: Pastel;
  stickers: Sticker[];
  photos: Photo[];
}

export interface Pin {
  id: string;
  cardId: string;
  linkId?: string;
  pageKey: string;
  day?: string;
}

export interface Settings {
  displayName: string;
  accent: Pastel;
  paper: PaperStyle;
  availability: Record<DayKey, number>;
  sample: boolean;
}

export interface PlannerData {
  app: "pudding-planner";
  version: 1;
  createdAt: string;
  updatedAt: string;
  courses: Course[];
  topics: Topic[];
  deliverables: Deliverable[];
  blocks: ManualBlock[];
  completedBlocks: Record<string, boolean>;
  quizzes: Quiz[];
  quizResults: QuizResult[];
  groups: HubGroup[];
  statuses: StatusPill[];
  cards: HubCard[];
  goals: Goal[];
  accomplishments: Accomplishment[];
  days: Record<string, DayNote>;
  months: Record<string, MonthNote>;
  weeks: Record<string, WeekNote>;
  pages: Record<string, PageDecor>;
  pins: Pin[];
  settings: Settings;
}

export interface PlannedBlock {
  id: string;
  deliverableId: string;
  courseId: string;
  title: string;
  date: string;
  startMin: number;
  durationMin: number;
  auto: true;
}

export type ScheduleStatus = "done" | "ontrack" | "start" | "deficit";

export interface DeliverableStatus {
  status: ScheduleStatus;
  label: string;
  detail: string;
  neededMinutes: number;
  scheduledMinutes: number;
  earliestStart?: string;
}
