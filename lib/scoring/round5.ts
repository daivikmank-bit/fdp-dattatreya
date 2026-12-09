import type { R5Answer, R5Key, ScoreResult } from "../content/types";

/** 2 pts correct verdict + 2 pts correct justification. */
export function scoreR5(a: R5Answer, k: R5Key): ScoreResult {
  const verdictCorrect = a.verdict === k.verdict;
  const justificationCorrect = a.justification === k.justification;
  return {
    points: (verdictCorrect ? 2 : 0) + (justificationCorrect ? 2 : 0),
    detail: { verdictCorrect, justificationCorrect },
  };
}
