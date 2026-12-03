import type { Quiz, QuizQuestion, Topic } from "./types.ts";
import { addDays, weekStart } from "./date.ts";

function hash(input: string): number {
  let value = 0;
  for (let index = 0; index < input.length; index += 1) {
    value = (value * 31 + input.charCodeAt(index)) % 100_000;
  }
  return value;
}

function shuffleDeterministic(values: string[], seed: string): string[] {
  const result = [...values];
  let state = hash(seed) + 7;
  for (let index = result.length - 1; index > 0; index -= 1) {
    state = (state * 1103515245 + 12345) % 2_147_483_648;
    const swap = state % (index + 1);
    [result[index], result[swap]] = [result[swap], result[index]];
  }
  return result;
}

function keyTermOf(objective: string, topic: Topic): string | null {
  if (objective.toLowerCase().includes(topic.title.toLowerCase())) return topic.title;
  const words = objective
    .replace(/[.,;:!?"'()[\]“”]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length >= 6 && !/^\d+$/.test(word))
    .sort((a, b) => b.length - a.length);
  return words[0] ?? null;
}

function poolFor(topic: Topic, courseTopics: Topic[]): string[] {
  return courseTopics.filter((item) => item.id !== topic.id).map((item) => item.title);
}

function withChoices(correct: string, pool: string[], seed: string): string[] {
  const unique = [...new Set(pool.filter((value) => value && value !== correct))].slice(0, 3);
  if (unique.length === 0) return [correct];
  const options = [correct, ...unique];
  const shuffled = shuffleDeterministic(options, seed);
  // Guarantee at least two choices when a distractor exists.
  return shuffled.length >= 2 ? shuffled : [correct, "None of these"];
}

export function buildQuiz(topic: Topic, courseTopics: Topic[], scheduledFor: string): Quiz {
  const objectives = topic.objectives.length > 0 ? topic.objectives : [topic.title];
  const pool = poolFor(topic, courseTopics);
  const choices = withChoices(topic.title, pool, `${topic.id}-title`);
  const questions: QuizQuestion[] = [];
  const base = hash(topic.id);

  const clozeObjective = objectives[0];
  const term = keyTermOf(clozeObjective, topic);
  if (term) {
    const blanked = clozeObjective.replace(new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"), "____");
    questions.push({
      id: `${topic.id}-q1`,
      type: "cloze",
      prompt: `Fill the blank: “${blanked}”`,
      options: withChoices(term, [...pool, ...(topic.objectives.flatMap((line) => line.split(/\s+/)) || [])], `${topic.id}-cloze`),
      answer: term,
      explanation: `From the Week ${topic.week} objective: “${clozeObjective}”`,
    });
  }

  questions.push({
    id: `${topic.id}-q2`,
    type: "match",
    prompt: `Which topic does this objective belong to? “${objectives[0]}”`,
    options: choices,
    answer: topic.title,
    explanation: `“${topic.title}” is scheduled in week ${topic.week}.`,
  });

  const weeks = [...new Set(courseTopics.map((item) => item.week))].sort((a, b) => a - b).slice(0, 5);
  questions.push({
    id: `${topic.id}-q3`,
    type: "week",
    prompt: `Which week covers “${topic.title}”?`,
    options: shuffleDeterministic(
      [...new Set([`Week ${topic.week}`, ...weeks.map((week) => `Week ${week}`)])].slice(0, 4),
      `${topic.id}-week`,
    ),
    answer: `Week ${topic.week}`,
  });

  const prereq = topic.prereqIds
    .map((id) => courseTopics.find((item) => item.id === id))
    .filter((item): item is Topic => Boolean(item))[0];
  if (prereq) {
    questions.push({
      id: `${topic.id}-q4`,
      type: "depend",
      prompt: `“${topic.title}” builds on which earlier topic?`,
      options: withChoices(prereq.title, pool, `${topic.id}-dep`),
      answer: prereq.title,
    });
  } else {
    questions.push({
      id: `${topic.id}-q4`,
      type: "truefalse",
      prompt: `“${topic.title}” has no prerequisite topics in this course.`,
      options: ["True", "False"],
      answer: "True",
    });
  }

  const foreign = courseTopics.find((item) => item.id !== topic.id && item.objectives.length > 0 && item.week < topic.week);
  const useForeign = base % 2 === 1 && Boolean(foreign);
  questions.push({
    id: `${topic.id}-q5`,
    type: "truefalse",
    prompt: useForeign
      ? `“${foreign!.objectives[0]}” is a learning objective for “${topic.title}”.`
      : `“${topic.title}” is reviewed after practice in this course's mastery stages.`,
    options: ["True", "False"],
    answer: useForeign ? "False" : "True",
    explanation: useForeign ? `That objective belongs to “${foreign!.title}”.` : "Mastery runs Lecture → Notes → Practice → Review.",
  });

  return {
    id: `quiz-${topic.id}`,
    courseId: topic.courseId,
    topicId: topic.id,
    title: `Recall check · ${topic.title}`,
    questions: questions.slice(0, 5),
    scheduledFor,
  };
}

export function quizDateForTopic(topicId: string, blockDates: string[], today: string): string {
  const dates = blockDates.filter(Boolean).sort();
  return dates[dates.length - 1] ?? addDays(today, 1);
}

export function quizDateForWeek(week: number, today: string): string {
  return addDays(weekStart(today), (Math.max(1, week) - 1) * 7 + 3);
}
