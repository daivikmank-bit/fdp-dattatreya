import type { R4Answer, R4Key, ScoreResult } from "../content/types";

/**
 * 3 pts correct card, 2 pts relevant justification,
 * 1 pt if at least one valid risk is ticked and no invalid one.
 * (3 scenarios x 6 = 18; the last 2 points are the facilitator's quality mark.)
 */
export function scoreR4(a: R4Answer, k: R4Key): ScoreResult {
  const cardCorrect = a.card === k.card;
  const justificationCorrect = a.justification === k.justification;
  const risks = new Set(a.risks);
  const valid = new Set(k.validRisks);
  const anyValid = [...risks].some((r) => valid.has(r));
  const anyInvalid = [...risks].some((r) => !valid.has(r));
  const risksCorrect = anyValid && !anyInvalid;
  return {
    points: (cardCorrect ? 3 : 0) + (justificationCorrect ? 2 : 0) + (risksCorrect ? 1 : 0),
    detail: { cardCorrect, justificationCorrect, risksCorrect },
  };
}
