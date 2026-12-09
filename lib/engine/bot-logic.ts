// Pure, deterministic bot behaviour (no I/O). The same bot + question always gives
// the same answer and timing, so repeated "catch-up" calls never disagree.
import { createHash } from "node:crypto";
import type {
  QuestionContent, R1Key, R3Content, R3Key, R4Content, R4Key, R5Content, R5Key, Verdict,
} from "@/lib/content/types";
import { MODEL_PROMPT } from "@/lib/scoring/round2-rubric";

export const BOT_NAMES = [
  "Neural Ninjas", "Prompt Pirates", "Byte Brigade", "Turing Titans",
  "Data Dynamos", "Logic Lions", "Circuit Sages", "Algo Avengers",
  "Tensor Tigers", "Vector Vipers", "Syntax Squad", "Model Mavericks",
];

/** Uniform number in [0, 1) from a string seed. */
export function h01(...parts: string[]): number {
  const d = createHash("sha256").update(parts.join("|")).digest();
  return d.readUInt32BE(0) / 2 ** 32;
}

/** Each bot has a skill between 0.45 and 0.75 (average ≈ 0.6) and a speed factor. */
export const skillOf = (botId: string) => 0.45 + 0.3 * h01(botId, "skill");
const speedOf = (botId: string) => 0.55 + 0.4 * h01(botId, "speed");

/** When a bot answers question i of n: spread across ~85% of the round, never after it closes. */
export function answerTime(botId: string, qid: string, i: number, n: number, opensMs: number, durationMs: number): number {
  const slot = (durationMs * 0.85) / Math.max(1, n);
  const t = opensMs + speedOf(botId) * slot * (i + 0.4 + 0.6 * h01(botId, qid, "t"));
  return Math.min(t, opensMs + durationMs - 1000);
}

const pickOther = <T,>(all: T[], not: T, seed: number): T => {
  const others = all.filter((x) => x !== not);
  return others[Math.floor(seed * others.length)] ?? not;
};

const PROMPTS = {
  high: [
    MODEL_PROMPT,
    "Act as an expert professor of data structures. Create an engaging 15-minute hands-on activity for B.Tech first-year students who know arrays, teaching singly and doubly linked lists with a real-life analogy. Avoid code and include two quiz questions. Format: lesson plan with sections and bullet points.",
  ],
  mid: [
    "You are a teacher. Create a lesson on linked lists for first-year students with some examples and a short quiz.",
    "Design an interactive class activity about singly linked lists for beginners. Keep it simple.",
  ],
  low: ["Explain linked lists simply", "make a linked list activity for my class", "linked list teaching ideas please"],
};

/** Builds a bot's answer from the key: correct with probability ≈ skill, otherwise a plausible wrong one. */
export function botAnswer(botId: string, qid: string, content: QuestionContent, key: unknown): unknown {
  const skill = skillOf(botId);
  const r = (tag: string) => h01(botId, qid, tag);
  const right = (tag: string) => r(tag) < skill;

  switch (content.kind) {
    case "human_or_ai": {
      const k = key as R1Key;
      const choice = right("c") ? k.truth : k.truth === "human" ? "ai" : "human";
      const confidence = (["low", "mid", "high"] as const)[Math.floor(r("conf") * 3)];
      return { choice, confidence };
    }
    case "prompt": {
      const q = r("p");
      const tier = q < skill - 0.25 ? "high" : q < skill + 0.2 ? "mid" : "low";
      const list = PROMPTS[tier];
      return { text: list[Math.floor(r("pi") * list.length)] };
    }
    case "catch_error": {
      const c = content as R3Content;
      const k = key as R3Key;
      const all = c.sentences.map((_, i) => i);
      const sentences = right("s") ? k.wrong : [pickOther(all, k.wrong[0], r("s2"))];
      const reason = right("r") ? k.reason : pickOther(c.reasons.map((x) => x.id), k.reason, r("r2"));
      return { sentences, reason };
    }
    case "collab": {
      const c = content as R4Content;
      const k = key as R4Key;
      const card = right("card") ? k.card : pickOther(["A", "B", "C"] as const, k.card, r("card2"));
      const justification = right("j") ? k.justification : pickOther(c.justifications.map((x) => x.id), k.justification, r("j2"));
      const risks = right("risk")
        ? [k.validRisks[Math.floor(r("risk2") * k.validRisks.length)]]
        : [pickOther(c.risks.map((x) => x.id), k.validRisks[0], r("risk3"))];
      return { card, justification, risks };
    }
    case "ethics": {
      const c = content as R5Content;
      const k = key as R5Key;
      const verdicts: Verdict[] = ["accept", "reject", "accept_conditions"];
      const verdict = right("v") ? k.verdict : pickOther(verdicts, k.verdict, r("v2"));
      const justification = right("j") ? k.justification : pickOther(c.justifications.map((x) => x.id), k.justification, r("j2"));
      return { verdict, justification };
    }
    default:
      return null;
  }
}
