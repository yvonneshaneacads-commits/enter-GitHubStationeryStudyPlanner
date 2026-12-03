import { toIso } from "./date.ts";

export interface ParsedTopic {
  title: string;
  week: number;
  objectives: string[];
  estHours: number;
}

export interface ParsedDeliverable {
  title: string;
  due: string;
  weight: number;
  estHours: number;
  category: string;
  raw: string;
}

export interface SyllabusParse {
  courseName: string;
  term: string;
  topics: ParsedTopic[];
  deliverables: ParsedDeliverable[];
  warnings: string[];
}

const MONTHS: Record<string, number> = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4,
  may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9,
  september: 9, oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12,
};

const DELIVERABLE_WORDS =
  /\b(due|deadline|submit|submission|assignment|project|exam|midterm|final|quiz|paper|essay|presentation|deliverable|portfolio|critique|milestone|reflection|prototype)\b/i;

const WEEK_HEADER =
  /^(?:week|module|unit|lesson|session)\s*#?\s*(\d{1,2})\b\s*[:\-–—.]?\s*(.*)$/i;

const BULLET = /^\s*(?:[•·◦▪-]|\*(?!\*)|–|\d{1,2}[.)])\s+/;

function normaliseYear(year: number): number {
  if (year < 100) return year + 2000;
  return year;
}

function makeIso(year: number, month: number, day: number): string | null {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const date = new Date(year, month - 1, day);
  if (date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return toIso(date);
}

interface DateMatch {
  iso: string;
  start: number;
  end: number;
  explicitYear: boolean;
}

/** Finds the first recognisable calendar date in a line of syllabus text. */
export function findDate(text: string, today: string): DateMatch | null {
  const fallbackYear = Number(today.slice(0, 4));
  const iso = /(\d{4})-(\d{2})-(\d{2})/.exec(text);
  if (iso) {
    const value = makeIso(Number(iso[1]), Number(iso[2]), Number(iso[3]));
    if (value) return { iso: value, start: iso.index, end: iso.index + iso[0].length, explicitYear: true };
  }

  const slashed = /(?<!\d)(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?(?!\d)/.exec(text);
  if (slashed) {
    const month = Number(slashed[1]);
    const day = Number(slashed[2]);
    const year = slashed[3] ? normaliseYear(Number(slashed[3])) : inferYear(month, fallbackYear, today);
    const value = makeIso(year, month, day);
    if (value) return { iso: value, start: slashed.index, end: slashed.index + slashed[0].length, explicitYear: Boolean(slashed[3]) };
  }

  const monthFirst = /\b([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,\s*(\d{4}))?/gi;
  let match: RegExpExecArray | null;
  while ((match = monthFirst.exec(text)) !== null) {
    const month = MONTHS[match[1].toLowerCase()];
    if (!month) continue;
    const day = Number(match[2]);
    const year = match[3] ? Number(match[3]) : inferYear(month, fallbackYear, today);
    const value = makeIso(year, month, day);
    if (value) {
      return { iso: value, start: match.index, end: match.index + match[0].length, explicitYear: Boolean(match[3]) };
    }
  }

  const dayFirst = /\b(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]{3,9})\.?(?:,?\s*(\d{4}))?/gi;
  while ((match = dayFirst.exec(text)) !== null) {
    const month = MONTHS[match[2].toLowerCase()];
    if (!month) continue;
    const day = Number(match[1]);
    const year = match[3] ? Number(match[3]) : inferYear(month, fallbackYear, today);
    const value = makeIso(year, month, day);
    if (value) {
      return { iso: value, start: match.index, end: match.index + match[0].length, explicitYear: Boolean(match[3]) };
    }
  }
  return null;
}

function inferYear(month: number, fallbackYear: number, today: string): number {
  const todayMonth = Number(today.slice(5, 7));
  // A January deadline read in December belongs to the next calendar year.
  if (month + 4 < todayMonth) return fallbackYear + 1;
  return fallbackYear;
}

function cleanupTitle(raw: string): string {
  let value = raw.replace(BULLET, "").trim();
  value = value.replace(/^(?:due|deadline|submit(?: by)?)\s*[:\-–—]?\s*/i, "");
  value = value.replace(/\s*[-–—:|]+\s*$/g, "").trim();
  value = value.replace(/\s{2,}/g, " ");
  if (value.length > 110) value = `${value.slice(0, 107).trim()}…`;
  return value;
}

function extractWeight(line: string): number | null {
  const percent = /(\d{1,3}(?:\.\d+)?)\s*%/.exec(line);
  if (percent) {
    const value = Number(percent[1]);
    return Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : null;
  }
  const labelled = /weight(?:ing)?\s*[:=\-]?\s*(\d{1,3}(?:\.\d+)?)/i.exec(line);
  if (labelled) {
    const value = Number(labelled[1]);
    return Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : null;
  }
  return null;
}

function extractHours(line: string): number | null {
  const match = /(\d+(?:\.\d+)?)\s*(?:h\b|hrs?\b|hours?\b)/i.exec(line);
  if (!match) return null;
  const value = Number(match[1]);
  return Number.isFinite(value) && value > 0 && value <= 80 ? Math.round(value * 10) / 10 : null;
}

function categoryOf(line: string): string {
  if (/\b(exam|midterm|final|quiz|test)\b/i.test(line)) return "exam";
  if (/\b(project|portfolio|prototype|critique|studio)\b/i.test(line)) return "project";
  if (/\b(paper|essay|reflection|report|write)\b/i.test(line)) return "writing";
  return "assignment";
}

/**
 * Deterministic, rule-based syllabus parser. It is a starting point for the
 * review screen, not an authority: every parsed row stays editable.
 */
export function parseSyllabus(text: string, today: string): SyllabusParse {
  const warnings: string[] = [];
  const lines = text
    .replace(/\r/g, "")
    .split("\n")
    .map((line) => line.replace(/\t/g, " ").trimEnd());
  const nonEmpty = lines.filter((line) => line.trim().length > 0);

  let courseName = "";
  const labelled = /^\s*(?:course|class|module)\s*(?:title|name)?\s*[:\-–]\s*(.+)$/i.exec(nonEmpty[0] ?? "");
  if (labelled) courseName = labelled[1].trim();
  if (!courseName) {
    const candidate = nonEmpty.find(
      (line) =>
        line.trim().length >= 3 &&
        line.trim().length <= 90 &&
        !/^(syllabus|course outline|weekly schedule|schedule|instructor|office hours)\b/i.test(line.trim()) &&
        !WEEK_HEADER.test(line.trim()) &&
        !findDate(line, today),
    );
    if (candidate) courseName = candidate.replace(/[:\-–]\s*$/, "").trim();
  }
  courseName = courseName.replace(/\s+syllabus$/i, "").trim() || "Imported course";

  const termMatch = /(fall|winter|spring|summer)\s+(\d{4})/i.exec(text);
  const term = termMatch ? `${capitalise(termMatch[1])} ${termMatch[2]}` : "";

  const topics: ParsedTopic[] = [];
  const deliverables: ParsedDeliverable[] = [];
  let current: ParsedTopic | null = null;
  let currentIsFallback = false;

  for (let index = 0; index < lines.length; index += 1) {
    const raw = lines[index];
    const line = raw.trim();
    if (!line) continue;

    const weekMatch = WEEK_HEADER.exec(line);
    if (weekMatch) {
      let title = weekMatch[2].replace(/^[:\-–—.\s]+/, "").trim();
      if (!title && lines[index + 1] && !BULLET.test(lines[index + 1]) && lines[index + 1].trim().length <= 100) {
        title = lines[index + 1].trim();
      }
      current = {
        title: cleanupTitle(title) || `Week ${weekMatch[1]}`,
        week: Number(weekMatch[1]),
        objectives: [],
        estHours: 3,
      };
      currentIsFallback = false;
      topics.push(current);
      continue;
    }

    if (!current) {
      const numbered = /^(\d{1,2})[.)]\s+(.{3,90})$/.exec(line);
      const looksLikeWeek = /^(week|module|unit)\b/i.test(line);
      if (numbered && !looksLikeWeek && !DELIVERABLE_WORDS.test(numbered[2])) {
        current = { title: cleanupTitle(numbered[2]), week: Number(numbered[1]), objectives: [], estHours: 3 };
        currentIsFallback = true;
        topics.push(current);
        continue;
      }
    }

    // Deliverables can appear inside week sections, so scan every line.
    const date = findDate(line, today);
    if (date && DELIVERABLE_WORDS.test(line)) {
      const weight = extractWeight(line);
      const hours = extractHours(line);
      const strippedDate = line.slice(0, date.start) + " " + line.slice(date.end);
      const title = cleanupTitle(
        strippedDate
          .replace(/(\d{1,3}(?:\.\d+)?)\s*%/g, " ")
          .replace(/\bweight(?:ing)?\s*[:=\-]?\s*\d{1,3}(?:\.\d+)?%?/gi, " "),
      );
      const fallbackName = categoryOf(line) === "exam" ? "Exam" : "Deliverable";
      deliverables.push({
        title: title || `${fallbackName} · ${date.iso}`,
        due: date.iso,
        weight: weight ?? 0,
        estHours: hours ?? 3,
        category: categoryOf(line),
        raw: line,
      });
      continue;
    }

    if (current && (BULLET.test(raw) || /^objectives?\s*:/i.test(line))) {
      const objective = cleanupTitle(line.replace(/^objectives?\s*:/i, ""));
      if (objective.length >= 5 && current.objectives.length < 6 && !findDate(objective, today)) {
        current.objectives.push(objective);
      }
    }
  }

  for (const topic of topics) {
    topic.objectives = [...new Set(topic.objectives)];
  }

  const seenDeliverables = new Set<string>();
  const uniqueDeliverables = deliverables.filter((item) => {
    const key = `${item.title.toLowerCase()}|${item.due}`;
    if (seenDeliverables.has(key)) return false;
    seenDeliverables.add(key);
    return true;
  });

  const weightSum = uniqueDeliverables.reduce((total, item) => total + item.weight, 0);
  if (uniqueDeliverables.length > 0 && weightSum > 0 && Math.abs(weightSum - 100) > 1) {
    warnings.push(`Parsed weights add up to ${Math.round(weightSum)}%, not 100%. Adjust them before saving.`);
  }
  if (uniqueDeliverables.some((item) => item.weight === 0)) {
    warnings.push("Some items have no grading weight — fill those in if they count toward the final grade.");
  }
  if (uniqueDeliverables.length === 0) {
    warnings.push("No dated deliverables were detected. Add them manually after saving.");
  }
  if (topics.length === 0) {
    warnings.push("No weekly topics were detected. Add topics in the Syllabus spread.");
  }
  if (currentIsFallback && topics.length > 0) {
    warnings.push("Topics came from a numbered list rather than week headings — check the week numbers.");
  }

  return {
    courseName,
    term,
    topics: topics.slice(0, 40),
    deliverables: uniqueDeliverables.slice(0, 40),
    warnings: [...new Set(warnings)],
  };
}

function capitalise(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
}
