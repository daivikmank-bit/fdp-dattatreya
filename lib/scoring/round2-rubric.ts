import type { R2Answer, ScoreResult } from "../content/types";

export const CRITERIA = ["context", "role", "task", "constraints", "format"] as const;
export type Criterion = (typeof CRITERIA)[number];

export const CRITERION_LABEL: Record<Criterion, string> = {
  context: "Context",
  role: "Role",
  task: "Task",
  constraints: "Constraints",
  format: "Output format",
};

type Group = { pts: number; re: RegExp };

// Each group adds its points once (first match), and each criterion is capped at 4.
const GROUPS: Record<Criterion, Group[]> = {
  context: [
    { pts: 1, re: /\bdata[- ]structures?\b/i },
    { pts: 1, re: /\blinked[- ]lists?\b/i },
    { pts: 1, re: /\b(first[- ]year|1st[- ]year|b\.?\s?tech|engineering students?|undergrad(uate)?s?|freshers?|sophomores?)\b/i },
    { pts: 1, re: /\b(know(s)? arrays|familiar with|already (know|understand|learn)|prior knowledge|beginners?|no prior|new to|basics? of)\b/i },
  ],
  role: [
    { pts: 2, re: /\b(you are|act as|acting as|take the role|as an? (experienced |expert |senior )?(educator|professor|teacher|instructor|lecturer|tutor))\b/i },
    { pts: 1, re: /\b(educator|professor|teacher|instructor|lecturer|tutor|faculty)\b/i },
    { pts: 1, re: /\b(experienced|expert|senior|seasoned|skilled|award[- ]winning)\b/i },
  ],
  task: [
    { pts: 1, re: /\b(design|create|plan|develop|prepare|build|generate|draft|outline|devise)\b/i },
    { pts: 1, re: /\b(activity|activities|lesson|exercise|game|worksheet|session|demonstration|demo|class)\b/i },
    { pts: 1, re: /\b(singly|doubly|circular)\b|\blinked[- ]list (operations|insertion|deletion|traversal|nodes?)\b|\b(insertion|deletion|traversal)\b/i },
    { pts: 1, re: /\b(interactive|engaging|hands[- ]on|group work|in groups|quiz|think[- ]pair|role[- ]play|participat\w*|analogy|real[- ]life|discussion)\b/i },
  ],
  constraints: [
    { pts: 1, re: /\b\d+[- ]?(min(ute)?s?|hours?)\b|\b(ten|fifteen|twenty|thirty)[- ]minutes?\b/i },
    { pts: 1, re: /\b(first[- ]year|beginners?|introductory|novice|entry[- ]level|level)\b/i },
    { pts: 1, re: /\b(assume|avoid|no code|without code|simple language|plain language|do not|don't|only|limit|under \d+|no more than|at most)\b/i },
    { pts: 1, re: /\b(two|three|four|five|six|\d+)\b[\w\s-]{0,40}?\b(questions?|examples?|steps?|activities|points|exercises?|problems?)\b/i },
  ],
  format: [
    { pts: 1, re: /\blesson plan\b/i },
    { pts: 1, re: /\btables?\b/i },
    { pts: 1, re: /\b(steps?|step[- ]by[- ]step|numbered)\b/i },
    { pts: 1, re: /\b(sections?|headings?|headers?)\b/i },
    { pts: 1, re: /\bbullets?( points?)?\b/i },
    { pts: 1, re: /\b(structured|structure|format(ted)?|template)\b/i },
    { pts: 1, re: /\b(timeline|time[- ]wise|minute[- ]by[- ]minute|schedule)\b/i },
  ],
};

export const MIN_LENGTH = 40;
export const SHORT_CAP = 4;

export type Match = { criterion: Criterion; phrase: string; index: number };
export type RubricResult = {
  scores: Record<Criterion, number>;
  total: number;
  matches: Match[];
  capped: boolean;
};

export function rubric(text: string): RubricResult {
  const t = text.trim();
  const scores = { context: 0, role: 0, task: 0, constraints: 0, format: 0 } as Record<Criterion, number>;
  const matches: Match[] = [];
  for (const c of CRITERIA) {
    let s = 0;
    for (const g of GROUPS[c]) {
      const m = g.re.exec(t);
      if (m) {
        s += g.pts;
        matches.push({ criterion: c, phrase: m[0], index: m.index });
      }
    }
    scores[c] = Math.min(4, s);
  }
  let total = CRITERIA.reduce((a, c) => a + scores[c], 0);
  const capped = t.length < MIN_LENGTH && total > SHORT_CAP;
  if (t.length < MIN_LENGTH) total = Math.min(total, SHORT_CAP);
  return { scores, total, matches, capped };
}

export function scoreR2(a: R2Answer): ScoreResult {
  const r = rubric(a.text);
  return { points: r.total, detail: { grader: "heuristic", ...r } };
}

/** Points per criterion from a facilitator's sliders, clamped. */
export function totalFromSliders(s: Partial<Record<Criterion, number>>): number {
  return CRITERIA.reduce((a, c) => a + Math.max(0, Math.min(4, Math.round(s[c] ?? 0))), 0);
}

const IMPROVE: Record<Criterion, string> = {
  role: "You are an experienced Computer Science educator.",
  context: "My students are first-year B.Tech engineering students who know arrays but are new to data structures.",
  task: "Design an interactive classroom activity that teaches singly and doubly linked lists.",
  constraints: "Keep it to 10 minutes, use simple language, avoid code, and include three quick check-for-understanding questions.",
  format: "Present it as a structured lesson plan with headings, a minute-by-minute timeline and bullet points.",
};

/** The team's prompt plus a template sentence for each criterion that scored below 3. */
export function improvePrompt(text: string, scores: Record<Criterion, number>) {
  const additions = CRITERIA.filter((c) => scores[c] < 3).map((c) => ({ criterion: c, sentence: IMPROVE[c] }));
  return { original: text.trim(), additions };
}

/** The model prompt used as the reference answer (unit-tested to score >= 18). */
export const MODEL_PROMPT =
  "You are an experienced Computer Science educator. Design a 10-minute interactive classroom activity to teach singly and doubly linked lists to first-year B.Tech engineering students who already know arrays but are beginners in data structures. Use simple language, avoid code, and include three quick check-for-understanding questions. Present the output as a structured lesson plan with headings, a timeline and bullet points.";
