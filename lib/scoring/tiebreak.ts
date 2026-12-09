import type { TiebreakAnswer, TiebreakKey } from "../content/types";

export type TbResponse = { teamId: string; answer: TiebreakAnswer; submittedAtMs: number };
export type TbRanked = TbResponse & { isCorrect: boolean; distance: number | null; rank: number };

/**
 * Choice: correct answers first, earliest server timestamp wins.
 * Number: closest answer wins, earliest breaks equal distance.
 * Teams that did not answer are ranked last by the caller.
 */
export function rankTiebreak(key: TiebreakKey, responses: TbResponse[]): TbRanked[] {
  const scored = responses.map((r) => {
    if (key.mode === "number") {
      const v = "value" in r.answer ? Number(r.answer.value) : NaN;
      const distance = Number.isFinite(v) ? Math.abs(v - key.value) : Number.POSITIVE_INFINITY;
      return { ...r, isCorrect: distance === 0, distance };
    }
    const isCorrect = "choice" in r.answer && r.answer.choice === key.choice;
    return { ...r, isCorrect, distance: null as number | null };
  });
  scored.sort((a, b) => {
    if (key.mode === "number") {
      const d = (a.distance ?? Infinity) - (b.distance ?? Infinity);
      if (d !== 0) return d;
    } else if (a.isCorrect !== b.isCorrect) {
      return a.isCorrect ? -1 : 1;
    }
    return a.submittedAtMs - b.submittedAtMs;
  });
  return scored.map((s, i) => ({ ...s, distance: s.distance === Infinity ? null : s.distance, rank: i + 1 }));
}
