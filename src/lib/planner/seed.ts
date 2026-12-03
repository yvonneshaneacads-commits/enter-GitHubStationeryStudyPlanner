import { addDays, monthKeyOf, todayIso, weekKeyOf, weekStart } from "./date.ts";
import { buildQuiz } from "./quiz.ts";
import type {
  Course,
  Deliverable,
  Goal,
  HubCard,
  HubGroup,
  ManualBlock,
  PlannerData,
  Settings,
  StatusPill,
  Topic,
} from "./types.ts";

export const DEFAULT_SETTINGS: Settings = {
  displayName: "my planner",
  accent: "matcha",
  paper: "grid",
  availability: { mon: 2, tue: 2, wed: 2, thu: 2, fri: 2, sat: 1.5, sun: 1 },
  sample: false,
};

export const DEFAULT_GROUPS: HubGroup[] = [
  { id: "g-school", name: "School", color: "matcha", order: 0 },
  { id: "g-built", name: "Built Apps", color: "sky", order: 1 },
  { id: "g-systems", name: "Notion & Systems", color: "butter", order: 2 },
];

export const DEFAULT_STATUSES: StatusPill[] = [
  { id: "s-active", name: "Active", color: "matcha", order: 0 },
  { id: "s-progress", name: "In Progress", color: "butter", order: 1 },
  { id: "s-shipped", name: "Shipped", color: "sky", order: 2 },
  { id: "s-reference", name: "Reference", color: "lavender", order: 3 },
  { id: "s-archived", name: "Archived", color: "strawberry", order: 4 },
];

export function emptyData(partial: Partial<PlannerData> = {}): PlannerData {
  const now = new Date().toISOString();
  return {
    app: "pudding-planner",
    version: 1,
    createdAt: now,
    updatedAt: now,
    courses: [],
    topics: [],
    deliverables: [],
    blocks: [],
    completedBlocks: {},
    quizzes: [],
    quizResults: [],
    groups: DEFAULT_GROUPS,
    statuses: DEFAULT_STATUSES,
    cards: [],
    goals: [],
    accomplishments: [],
    days: {},
    months: {},
    weeks: {},
    pages: {},
    pins: [],
    settings: { ...DEFAULT_SETTINGS, availability: { ...DEFAULT_SETTINGS.availability } },
    ...partial,
  };
}

export function seedData(): PlannerData {
  const today = todayIso();
  const monday = weekStart(today);
  const month = monthKeyOf(today);
  const week = weekKeyOf(today);

  const courses: Course[] = [
    {
      id: "course-ds",
      name: "Design Systems Studio",
      code: "DES 320",
      term: "Winter 2027",
      kind: "project",
      accent: "matcha",
      cardId: "card-ds",
      createdAt: today,
    },
    {
      id: "course-cog",
      name: "Cognitive Science 210",
      code: "COG 210",
      term: "Winter 2027",
      kind: "exam",
      accent: "sky",
      cardId: "card-cog",
      createdAt: today,
    },
  ];

  const topics: Topic[] = [
    {
      id: "topic-ds-1", courseId: "course-ds", title: "Foundations & Tokens", week: 1,
      objectives: ["Define a design token system with semantic naming", "Audit colour contrast across every component state"],
      prereqIds: [], stage: 4, estHours: 2, quizScore: 0.9,
    },
    {
      id: "topic-ds-2", courseId: "course-ds", title: "Component Anatomy", week: 2,
      objectives: ["Break a component into anatomy, states and variants", "Document component APIs for handoff"],
      prereqIds: ["topic-ds-1"], stage: 3, estHours: 2, quizScore: 0.8,
    },
    {
      id: "topic-ds-3", courseId: "course-ds", title: "Motion & Timing", week: 3,
      objectives: ["Choose easing curves that match product tone", "Prototype a 200ms micro-interaction in Figma"],
      prereqIds: ["topic-ds-2"], stage: 1, estHours: 3,
    },
    {
      id: "topic-ds-4", courseId: "course-ds", title: "Accessible Interactions", week: 4,
      objectives: ["Test keyboard focus order in a prototype", "Write alt text for decorative versus informative images"],
      prereqIds: ["topic-ds-2"], stage: 2, estHours: 2,
    },
    {
      id: "topic-ds-5", courseId: "course-ds", title: "Studio Critique", week: 5,
      objectives: ["Present a component library decision with evidence", "Give one actionable critique per peer"],
      prereqIds: ["topic-ds-3", "topic-ds-4"], stage: 0, estHours: 2,
    },
    {
      id: "topic-ds-6", courseId: "course-ds", title: "Ship the System", week: 6,
      objectives: ["Package the library with usage docs", "Cut a versioned release with a changelog"],
      prereqIds: ["topic-ds-5"], stage: 0, estHours: 4,
    },
    {
      id: "topic-cog-1", courseId: "course-cog", title: "Attention & Load", week: 1,
      objectives: ["Compare selective and divided attention tasks", "Explain cognitive load in interface design"],
      prereqIds: [], stage: 4, estHours: 2, quizScore: 0.9,
    },
    {
      id: "topic-cog-2", courseId: "course-cog", title: "Memory Systems", week: 2,
      objectives: ["Distinguish working memory from long-term memory", "Design a spaced-repetition schedule"],
      prereqIds: ["topic-cog-1"], stage: 3, estHours: 2, quizScore: 0.8,
    },
    {
      id: "topic-cog-3", courseId: "course-cog", title: "Decision Making", week: 3,
      objectives: ["Identify anchoring and availability biases", "Predict when a heuristic beats a full search"],
      prereqIds: ["topic-cog-2"], stage: 1, estHours: 2,
    },
    {
      id: "topic-cog-4", courseId: "course-cog", title: "Midterm Review", week: 4,
      objectives: ["Map each bias to a design countermeasure"],
      prereqIds: ["topic-cog-3"], stage: 0, estHours: 2,
    },
  ];

  const deliverables: Deliverable[] = [
    { id: "del-ds-1", courseId: "course-ds", title: "Token audit & rationale", category: "assignment", due: addDays(today, 5), weight: 10, estHours: 3, score: 88, done: true },
    { id: "del-ds-2", courseId: "course-ds", title: "Component library v1", category: "project", due: addDays(today, 9), weight: 25, estHours: 8, done: false },
    { id: "del-ds-3", courseId: "course-ds", title: "Motion prototype", category: "project", due: addDays(today, 10), weight: 15, estHours: 5, done: false },
    { id: "del-ds-4", courseId: "course-ds", title: "Accessibility walkthrough", category: "assignment", due: addDays(today, 16), weight: 15, estHours: 4, done: false },
    { id: "del-ds-5", courseId: "course-ds", title: "Studio critique presentation", category: "project", due: addDays(today, 23), weight: 15, estHours: 4, done: false },
    { id: "del-ds-6", courseId: "course-ds", title: "Final system release", category: "project", due: addDays(today, 37), weight: 20, estHours: 10, done: false },
    { id: "del-cog-1", courseId: "course-cog", title: "Weekly quiz 1", category: "exam", due: addDays(today, 3), weight: 5, estHours: 1, score: 90, done: true },
    { id: "del-cog-2", courseId: "course-cog", title: "Midterm exam", category: "exam", due: addDays(today, 10), weight: 30, estHours: 8, done: false },
    { id: "del-cog-3", courseId: "course-cog", title: "Research summary", category: "writing", due: addDays(today, 18), weight: 20, estHours: 4, done: false },
    { id: "del-cog-4", courseId: "course-cog", title: "Final exam", category: "exam", due: addDays(today, 38), weight: 45, estHours: 10, done: false },
  ];

  const blocks: ManualBlock[] = [
    {
      id: "block-class-1", courseId: "course-ds", title: "Studio seminar", date: addDays(monday, 0),
      startMin: 10 * 60, durationMin: 90, kind: "class",
    },
    {
      id: "block-read-1", courseId: "course-cog", topicId: "topic-cog-3", title: "Read ch. 3 · attention", date: addDays(today, 1),
      startMin: 19 * 60, durationMin: 60, kind: "study",
    },
  ];

  const goals: Goal[] = [
    { id: "goal-1", title: "Ship Island Bakery v2", note: "Ship the new menu page and a working cart.", target: 6, progress: 4, accent: "butter", due: addDays(today, 21), done: false },
    { id: "goal-2", title: "Crit-ready component library", note: "Tokens, three components, usage notes.", target: 5, progress: 2, accent: "matcha", due: addDays(today, 9), done: false },
    { id: "goal-3", title: "Read two papers a week", note: "Attention & memory, then decision making.", target: 8, progress: 3, accent: "sky", done: false },
  ];

  const cards: HubCard[] = [
    {
      id: "card-ds", title: "Design Systems Studio", description: "Crit-ready tokens, components and the studio repo.",
      groupId: "g-school", statusId: "s-active", frame: "polaroid", courseId: "course-ds", order: 0,
      links: [
        { id: "link-ds-1", label: "Camu course", url: "https://camu.example.edu/des320", platform: "lms" },
        { id: "link-ds-2", label: "Notion workspace", url: "https://notion.so/des320-studio", platform: "notion" },
        { id: "link-ds-3", label: "RemNote deck", url: "https://remnote.com/deck/des320", platform: "remnote" },
        { id: "link-ds-4", label: "GitHub repo", url: "https://github.com/example/design-system", platform: "github" },
      ],
    },
    {
      id: "card-cog", title: "Cognitive Science 210", description: "Exam course — attention, memory, decisions.",
      groupId: "g-school", statusId: "s-progress", frame: "clean", courseId: "course-cog", order: 1,
      links: [
        { id: "link-cog-1", label: "Camu course", url: "https://camu.example.edu/cog210", platform: "lms" },
        { id: "link-cog-2", label: "Reading folder", url: "https://drive.google.com/drive/cog210", platform: "drive" },
        { id: "link-cog-3", label: "Midterm deck", url: "https://remnote.com/deck/cog210", platform: "remnote" },
      ],
    },
    {
      id: "card-bakery", title: "Island Bakery", description: "A tiny kawaii bakery site with a working cart.",
      groupId: "g-built", statusId: "s-shipped", frame: "phone", order: 0,
      links: [
        { id: "link-bakery-1", label: "Live app", url: "https://island-bakery.example.app", platform: "app" },
        { id: "link-bakery-2", label: "GitHub", url: "https://github.com/example/island-bakery", platform: "github" },
      ],
    },
    {
      id: "card-planner", title: "Pudding Planner", description: "This planner — spreads, stickers and syllabus engine.",
      groupId: "g-built", statusId: "s-progress", frame: "sticky", order: 1,
      links: [
        { id: "link-planner-1", label: "GitHub repo", url: "https://github.com/example/pudding-planner", platform: "github" },
        { id: "link-planner-2", label: "Live app", url: "https://example.github.io/pudding-planner", platform: "app" },
      ],
    },
    {
      id: "card-notion", title: "Second Brain", description: "Course notes, weekly reviews and reading queue.",
      groupId: "g-systems", statusId: "s-reference", frame: "washi", order: 0,
      links: [
        { id: "link-notion-1", label: "Notion home", url: "https://notion.so/second-brain", platform: "notion" },
        { id: "link-notion-2", label: "Templates drive", url: "https://drive.google.com/drive/templates", platform: "drive" },
      ],
    },
    {
      id: "card-focus", title: "Focus Timer", description: "45/10 pomodoro with a soft chime.",
      groupId: "g-systems", statusId: "s-active", frame: "clean", order: 1,
      links: [
        { id: "link-focus-1", label: "Live app", url: "https://focus-timer.example.app", platform: "app" },
        { id: "link-focus-2", label: "Source", url: "https://github.com/example/focus-timer", platform: "github" },
      ],
    },
  ];

  const quizzes = [
    buildQuiz(topics.find((topic) => topic.id === "topic-cog-2")!, topics.filter((topic) => topic.courseId === "course-cog"), addDays(today, -2)),
    buildQuiz(topics.find((topic) => topic.id === "topic-ds-3")!, topics.filter((topic) => topic.courseId === "course-ds"), addDays(today, 1)),
    buildQuiz(topics.find((topic) => topic.id === "topic-cog-3")!, topics.filter((topic) => topic.courseId === "course-cog"), addDays(today, 2)),
    buildQuiz(topics.find((topic) => topic.id === "topic-ds-4")!, topics.filter((topic) => topic.courseId === "course-ds"), addDays(today, 4)),
  ];

  return emptyData({
    courses,
    topics,
    deliverables,
    blocks,
    quizzes,
    quizResults: [
      {
        id: "result-1", quizId: "quiz-topic-cog-2", topicId: "topic-cog-2", courseId: "course-cog",
        correct: 4, total: 5, takenAt: addDays(today, -2),
      },
    ],
    cards,
    goals,
    accomplishments: [
      {
        id: "win-1",
        date: today,
        text: "Print token sheet",
        source: "day",
        sourceId: "day-1",
        createdAt: `${today}T09:20:00.000Z`,
      },
      {
        id: "win-2",
        date: today,
        text: "Lock the component library scope",
        source: "month",
        sourceId: "m-1",
        createdAt: `${today}T10:05:00.000Z`,
      },
    ],
    days: {
      [today]: {
        notes: "Studio critique prep — bring the token sheet and two motion studies.",
        checklist: [
          { id: "day-1", text: "Print token sheet", done: true },
          { id: "day-2", text: "Record 200ms transition", done: false },
          { id: "day-3", text: "Read cognitive load paper", done: false },
        ],
      },
      [addDays(today, 2)]: {
        notes: "Evening recall quiz, then a short walk.",
        checklist: [{ id: "day-4", text: "Quiz: Attention & Load", done: false }],
      },
    },
    months: {
      [month]: {
        checklist: [
          { id: "m-1", text: "Lock the component library scope", done: true },
          { id: "m-2", text: "Book a library crit slot", done: false },
          { id: "m-3", text: "Back up planner JSON", done: false },
        ],
        miniSchedule: [
          { id: "mini-1", label: "Studio seminar", time: "Mon 10:00" },
          { id: "mini-2", label: "Deep work block", time: "Wed 18:00" },
          { id: "mini-3", label: "Recall quizzes", time: "Evenings" },
        ],
        memo: "Two crunch weeks this month. Front-load motion work and protect Thursday evenings.",
      },
    },
    weeks: {
      [week]: {
        notes: "Motion prototype is the risky one — start it before the midterm revision week. Pinned the studio card here for quick launch.",
      },
    },
    pages: {
      [`monthly:${month}`]: {
        paper: "grid",
        stickers: [{ id: "sticker-1", kind: "star", x: 86, y: 9, size: 54, rotation: 12, z: 1 }],
        photos: [],
      },
      [`weekly:${week}`]: {
        paper: "dot",
        stickers: [
          { id: "sticker-2", kind: "pudding", x: 8, y: 78, size: 62, rotation: -6, z: 1 },
          { id: "sticker-3", kind: "clover", x: 90, y: 22, size: 44, rotation: 18, z: 2 },
        ],
        photos: [],
      },
    },
    pins: [{ id: "pin-1", cardId: "card-ds", pageKey: `weekly:${week}` }],
    settings: { ...DEFAULT_SETTINGS, sample: true },
  });
}
