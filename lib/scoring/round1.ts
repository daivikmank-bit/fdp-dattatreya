import type { R1Answer, R1Key, ScoreResult } from "../content/types";

export const R1_POINTS = 2;

export function scoreR1(a: R1Answer, k: R1Key): ScoreResult {
  const correct = a.choice === k.truth || (k.alsoAccept?.includes(a.choice) ?? false);
  return { points: correct ? R1_POINTS : 0, detail: { correct, confidence: a.confidence } };
}

/**
 * Speed bonus, applied on complete-round once all 8 are answered.
 * Needs at least 5 correct so fast random clicking earns nothing.
 */
export function speedBonus(correct: number, msLeft: number, durationMs: number): number {
  if (correct < 5 || durationMs <= 0) return 0;
  const f = msLeft / durationMs;
  return f >= 0.5 ? 4 : f >= 0.25 ? 2 : 0;
}

/** "You were Very confident on 5 items and right on 3" */
export function calibration(rows: { confidence: R1Answer["confidence"]; correct: boolean }[]) {
  const out = { low: { n: 0, right: 0 }, mid: { n: 0, right: 0 }, high: { n: 0, right: 0 } };
  for (const r of rows) {
    out[r.confidence].n++;
    if (r.correct) out[r.confidence].right++;
  }
  return out;
}
