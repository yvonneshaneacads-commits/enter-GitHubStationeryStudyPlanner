import type { Topic } from "./types.ts";

export const STAGES = ["Lecture / Reading", "Notes", "Practice / Output", "Review"] as const;

export function masteryPercent(topic: Topic): number {
  return Math.round((Math.min(4, Math.max(0, topic.stage)) / 4) * 100);
}

export type TopicState = "blocked" | "at-risk" | "open" | "mastered";

export interface TopicGraph {
  nodes: { id: string; depth: number; row: number }[];
  edges: { from: string; to: string }[];
  depthById: Record<string, number>;
  cycleIds: Set<string>;
}

/** Layered dependency layout: depth = longest prerequisite chain. */
export function buildTopicGraph(topics: Topic[]): TopicGraph {
  const byId = new Map(topics.map((topic) => [topic.id, topic]));
  const depthById: Record<string, number> = {};
  const cycleIds = new Set<string>();

  const depthOf = (id: string, seen: Set<string>): number => {
    if (depthById[id] !== undefined) return depthById[id];
    if (seen.has(id)) {
      cycleIds.add(id);
      return 0;
    }
    const topic = byId.get(id);
    if (!topic) return 0;
    const parents = topic.prereqIds.filter((parentId) => byId.has(parentId));
    if (parents.length === 0) {
      depthById[id] = 0;
      return 0;
    }
    const nextSeen = new Set(seen);
    nextSeen.add(id);
    const depth = Math.max(...parents.map((parentId) => depthOf(parentId, nextSeen))) + 1;
    depthById[id] = depth;
    return depth;
  };

  const sorted = [...topics].sort((a, b) => a.week - b.week || a.title.localeCompare(b.title));
  for (const topic of sorted) depthOf(topic.id, new Set());

  const rowByDepth: Record<number, number> = {};
  const nodes = sorted.map((topic) => {
    const depth = depthById[topic.id] ?? 0;
    const row = rowByDepth[depth] ?? 0;
    rowByDepth[depth] = row + 1;
    return { id: topic.id, depth, row };
  });

  const edges: { from: string; to: string }[] = [];
  for (const topic of sorted) {
    for (const parentId of topic.prereqIds) {
      if (byId.has(parentId)) edges.push({ from: parentId, to: topic.id });
    }
  }
  return { nodes, edges, depthById, cycleIds };
}

export function topicState(topic: Topic, byId: Map<string, Topic>): TopicState {
  if (topic.stage >= 4) return "mastered";
  const prereqs = topic.prereqIds.map((id) => byId.get(id)).filter((item): item is Topic => Boolean(item));
  if (prereqs.some((parent) => parent.stage < 2 || parent.remediation)) return "blocked";
  if (prereqs.some((parent) => parent.stage < 3)) return "at-risk";
  return "open";
}

export function blockingPrereqs(topic: Topic, byId: Map<string, Topic>): Topic[] {
  return topic.prereqIds
    .map((id) => byId.get(id))
    .filter((item): item is Topic => item !== undefined && (item.stage < 3 || Boolean(item.remediation)));
}

export function downstreamTopics(topicId: string, topics: Topic[]): Topic[] {
  const found = new Set<string>();
  let frontier = [topicId];
  while (frontier.length > 0) {
    const next: string[] = [];
    for (const topic of topics) {
      if (frontier.some((id) => topic.prereqIds.includes(id)) && !found.has(topic.id)) {
        found.add(topic.id);
        next.push(topic.id);
      }
    }
    frontier = next;
  }
  return topics.filter((topic) => found.has(topic.id));
}

export function remediationTopic(topic: Topic, topics: Topic[]): Topic | null {
  const byId = new Map(topics.map((item) => [item.id, item]));
  const prereqs = blockingPrereqs(topic, byId);
  if (prereqs.length === 0) return null;
  return [...prereqs].sort((a, b) => a.stage - b.stage || a.title.localeCompare(b.title))[0];
}

export function applyQuizScore(topic: Topic, accuracy: number): Topic {
  const rounded = Math.round(accuracy * 100) / 100;
  if (rounded >= 0.8) {
    return { ...topic, quizScore: rounded, stage: Math.min(4, topic.stage + 1), remediation: false };
  }
  if (rounded >= 0.6) {
    return { ...topic, quizScore: rounded, remediation: false };
  }
  return { ...topic, quizScore: rounded, stage: Math.max(0, topic.stage - 1), remediation: true };
}

export function stageLabel(stage: number): string {
  return STAGES[Math.min(3, Math.max(0, stage - 1))] ?? "Not started";
}
