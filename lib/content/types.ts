// Shared question/answer types. Safe for the browser: contains no answer keys.

export type RoundNo = 1 | 2 | 3 | 4 | 5;
export type QuestionKind = "human_or_ai" | "prompt" | "catch_error" | "collab" | "ethics" | "tiebreak";

export type Option = { id: string; text: string };

// ---------------------------------------------------------------- content (what players see)
export type R1Content = {
  kind: "human_or_ai";
  label: string; // e.g. "Research abstract"
  media: { type: "text"; text: string } | { type: "image"; src: string; alt: string };
};
export type R2Content = { kind: "prompt"; title: string; challenge: string; maxChars: number };
export type R3Content = { kind: "catch_error"; topic: string; question: string; sentences: string[]; reasons: Option[] };
export type R4Card = { id: "A" | "B" | "C"; label: string; produces: string; time: string; strength: string };
export type R4Content = {
  kind: "collab";
  scenario: string;
  brief: string;
  cards: R4Card[];
  justifications: Option[];
  risks: Option[];
};
export type R5Content = {
  kind: "ethics";
  caseTitle: string;
  evidence: string[];
  motion: string;
  justifications: Option[];
};
export type TiebreakContent =
  | { kind: "tiebreak"; mode: "number"; question: string; unit?: string }
  | { kind: "tiebreak"; mode: "choice"; question: string; options: Option[] };

export type QuestionContent = R1Content | R2Content | R3Content | R4Content | R5Content | TiebreakContent;

// ---------------------------------------------------------------- answers (what players send)
export type R1Answer = { choice: "human" | "ai" | "cannot"; confidence: "low" | "mid" | "high" };
export type R2Answer = { text: string };
export type R3Answer = { sentences: number[]; reason: string };
export type R4Answer = { card: "A" | "B" | "C"; justification: string; risks: string[]; note?: string };
export type Verdict = "accept" | "reject" | "accept_conditions";
export type R5Answer = { verdict: Verdict; justification: string };
export type TiebreakAnswer = { value: number } | { choice: string };

// ---------------------------------------------------------------- keys (server only, never sent before reveal)
export type R1Key = { truth: "human" | "ai"; alsoAccept?: string[] };
export type R2Key = Record<string, never>;
export type R3Key = { wrong: number[]; reason: string };
export type R4Key = { card: "A" | "B" | "C"; justification: string; validRisks: string[] };
export type R5Key = { verdict: Verdict; justification: string };
export type TiebreakKey = { mode: "number"; value: number } | { mode: "choice"; choice: string };

// Reveal payloads (shown after answering / at reveal)
export type Reveal = {
  explanation: string;
  tip?: string;
  source?: string;
  [k: string]: unknown;
};

export type ScoreResult = { points: number; detail?: Record<string, unknown> };

export const ROUNDS: Record<RoundNo, { title: string; theme: string; durationS: number; kind: QuestionKind; takeaway: string; competency: string; badge: string; bullets: string[] }> = {
  1: {
    title: "Human or AI?",
    theme: "AI awareness",
    durationS: 240,
    kind: "human_or_ai",
    takeaway: "AI awareness begins with understanding what AI can and cannot reliably do.",
    competency: "AI awareness",
    badge: "AI Spotter",
    bullets: [
      "8 items: texts and images",
      "Decide: made by a Human, by AI, or cannot determine",
      "Say how confident you are. Finish fast for a speed bonus",
    ],
  },
  2: {
    title: "Prompt Engineering Battle",
    theme: "Prompt literacy",
    durationS: 90,
    kind: "prompt",
    takeaway: "Better prompts lead to more relevant, structured and useful AI assistance.",
    competency: "Prompt literacy",
    badge: "Prompt Pro",
    bullets: [
      "Write one prompt for the teaching challenge",
      "90 seconds, 500 characters",
      "Scored on context, role, task, constraints and output format",
    ],
  },
  3: {
    title: "Catch the AI!",
    theme: "Critical verification",
    durationS: 300,
    kind: "catch_error",
    takeaway: "AI fluency is not just about generating answers; it is about questioning, verifying and validating them.",
    competency: "Critical verification",
    badge: "Fact Guardian",
    bullets: [
      "Each AI response hides one wrong sentence",
      "Tap the wrong sentence",
      "Then pick the reason it is wrong",
    ],
  },
  4: {
    title: "Human vs AI vs Human + AI",
    theme: "Collaborative judgment",
    durationS: 360,
    kind: "collab",
    takeaway: "AI provides speed and scale; humans contribute context, judgment, creativity and accountability.",
    competency: "Collaborative judgment",
    badge: "Co-Pilot",
    bullets: [
      "3 academic scenarios, 3 possible approaches",
      "Pick the best approach and justify it",
      "Flag the risks you would watch for",
    ],
  },
  5: {
    title: "The AI Ethics Court",
    theme: "Responsible use",
    durationS: 300,
    kind: "ethics",
    takeaway: "Responsible AI is not optional. It is the foundation of trustworthy academic excellence.",
    competency: "Responsible use",
    badge: "Ethics Champion",
    bullets: [
      "You are the Academic Ethics Committee",
      "Rule on each motion: Accept, Reject or Accept with conditions",
      "Then choose the justification for your ruling",
    ],
  },
};
