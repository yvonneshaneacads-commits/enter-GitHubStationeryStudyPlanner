import test from "node:test";
import assert from "node:assert/strict";
import { findCrunch, scheduleDeliverables } from "./scheduler.ts";
import { gradeSummary, whatIf } from "./grades.ts";
import { applyQuizScore, buildTopicGraph, downstreamTopics, topicState } from "./mastery.ts";
import { parseSyllabus } from "./parser.ts";
import { buildQuiz } from "./quiz.ts";
import type { DayKey, Deliverable, Topic } from "./types.ts";

const availability = (hours: number): Record<DayKey, number> => ({
  mon: hours,
  tue: hours,
  wed: hours,
  thu: hours,
  fri: hours,
  sat: hours,
  sun: hours,
});

function deliverable(overrides: Partial<Deliverable> & { id: string }): Deliverable {
  return {
    courseId: "course-1",
    title: "Deliverable",
    due: "2026-12-20",
    weight: 20,
    estHours: 3,
    done: false,
    ...overrides,
  };
}

test("findCrunch groups deadlines inside a 48-hour window", () => {
  const result = findCrunch([
    { id: "a", due: "2026-12-10" },
    { id: "b", due: "2026-12-11" },
    { id: "c", due: "2026-12-20" },
  ]);
  assert.ok(result.crunched.has("a"));
  assert.ok(result.crunched.has("b"));
  assert.equal(result.crunched.has("c"), false);
  assert.equal(result.byWeek["2026-W50"], 2);
});

test("scheduler lays blocks before the due date and reports a start-soon state", () => {
  const today = "2026-12-03";
  const items = [deliverable({ id: "d1", due: "2026-12-08", estHours: 4 })];
  const result = scheduleDeliverables({ deliverables: items, today, availability: availability(2), manualBlocks: [] });
  const status = result.statuses.d1;
  assert.equal(status.scheduledMinutes, 240);
  assert.equal(status.status, "start");
  assert.ok(result.blocks.length >= 3);
  assert.ok(result.blocks.every((block) => block.date < "2026-12-08"));
});

test("scheduler reports a time deficit when no capacity exists", () => {
  const today = "2026-12-03";
  const items = [deliverable({ id: "d1", due: "2026-12-06", estHours: 5 })];
  const result = scheduleDeliverables({ deliverables: items, today, availability: availability(0), manualBlocks: [] });
  assert.equal(result.statuses.d1.status, "deficit");
  assert.equal(result.blocks.length, 0);
});

test("scheduler leaves completed deliverables out of the plan", () => {
  const result = scheduleDeliverables({
    deliverables: [deliverable({ id: "done", done: true })],
    today: "2026-12-03",
    availability: availability(2),
    manualBlocks: [],
  });
  assert.equal(result.statuses.done, undefined);
});

test("grade math computes standing, required scores and unreachable targets", () => {
  const items = [
    deliverable({ id: "graded", weight: 30, score: 90, due: "2026-12-05" }),
    deliverable({ id: "open", weight: 70, due: "2026-12-20" }),
  ];
  const summary = gradeSummary(items);
  assert.equal(summary.currentPercent, 90);
  assert.equal(summary.remainingWeight, 70);

  const reachable = whatIf(items, 90);
  assert.equal(reachable.possible, true);
  assert.equal(Math.round(reachable.requiredPercent ?? 0), 90);

  const impossible = whatIf(items, 98);
  assert.equal(impossible.possible, false);
  assert.match(impossible.message, /Not reachable/);
});

test("grade math with no scores reports no standing", () => {
  const summary = gradeSummary([deliverable({ id: "open" })]);
  assert.equal(summary.currentPercent, null);
  assert.equal(summary.letter, null);
});

const topic = (overrides: Partial<Topic> & { id: string }): Topic => ({
  courseId: "course-1",
  title: overrides.id,
  week: 1,
  objectives: ["A test objective"],
  prereqIds: [],
  stage: 0,
  estHours: 2,
  ...overrides,
});

test("dependency tree depth and blocked states follow prerequisites", () => {
  const topics = [
    topic({ id: "a", title: "Foundations", stage: 1 }),
    topic({ id: "b", title: "Components", stage: 0, prereqIds: ["a"], week: 2 }),
    topic({ id: "c", title: "Release", stage: 0, prereqIds: ["b"], week: 3 }),
  ];
  const graph = buildTopicGraph(topics);
  assert.equal(graph.depthById.a, 0);
  assert.equal(graph.depthById.b, 1);
  assert.equal(graph.depthById.c, 2);

  const byId = new Map(topics.map((item) => [item.id, item]));
  assert.equal(topicState(topics[0], byId), "open");
  assert.equal(topicState(topics[1], byId), "blocked");
  assert.equal(topicState(topics[2], byId), "blocked");
  assert.deepEqual(
    downstreamTopics("a", topics).map((item) => item.id),
    ["b", "c"],
  );
});

test("quiz accuracy moves mastery and flags remediation", () => {
  const base = topic({ id: "a", stage: 3 });
  assert.equal(applyQuizScore(base, 0.9).stage, 4);
  assert.equal(applyQuizScore(base, 0.7).stage, 3);
  const failed = applyQuizScore(topic({ id: "b", stage: 1 }), 0.2);
  assert.equal(failed.stage, 0);
  assert.equal(failed.remediation, true);
});

test("syllabus parser extracts course, weekly topics and dated deliverables", () => {
  const text = `Design Systems Studio
Fall 2026
Week 1 — Foundations & Tokens
• Define a semantic token system
• Audit contrast across states
Week 2 — Component Anatomy
• Document component APIs
Project 2 due Oct 12 — 25% — 6 hours
Midterm exam on 11/20/2026 worth 30%`;
  const parsed = parseSyllabus(text, "2026-12-03");
  assert.equal(parsed.courseName, "Design Systems Studio");
  assert.equal(parsed.term, "Fall 2026");
  assert.equal(parsed.topics.length, 2);
  assert.equal(parsed.topics[0].title, "Foundations & Tokens");
  assert.ok(parsed.topics[0].objectives.some((line) => line.includes("semantic token")));
  assert.equal(parsed.deliverables.length, 2);
  const project = parsed.deliverables.find((item) => item.title.includes("Project 2"));
  assert.ok(project);
  assert.equal(project?.due, "2026-10-12");
  assert.equal(project?.weight, 25);
  assert.equal(project?.estHours, 6);
  const exam = parsed.deliverables.find((item) => item.category === "exam");
  assert.equal(exam?.due, "2026-11-20");
  assert.equal(exam?.weight, 30);
  assert.ok(parsed.warnings.some((warning) => warning.includes("weights")));
});

test("quiz generator always builds five answerable questions", () => {
  const topics = [
    topic({ id: "a", title: "Foundations", week: 1, objectives: ["Define a semantic token system"] }),
    topic({ id: "b", title: "Components", week: 2, prereqIds: ["a"], objectives: ["Document component APIs"] }),
    topic({ id: "c", title: "Motion", week: 3, prereqIds: ["b"], objectives: ["Choose easing curves for product tone"] }),
  ];
  const quiz = buildQuiz(topics[2], topics, "2026-12-04");
  assert.equal(quiz.questions.length, 5);
  assert.equal(new Set(quiz.questions.map((question) => question.id)).size, 5);
  for (const question of quiz.questions) {
    assert.ok(question.options.length >= 1);
    assert.ok(question.options.includes(question.answer));
  }
});
