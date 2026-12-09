import type { R3Answer, R3Key, ScoreResult } from "../content/types";

/** 3 pts if the selected sentence set equals the error set exactly, +1 for the correct reason. */
export function scoreR3(a: R3Answer, k: R3Key): ScoreResult {
  const sel = [...new Set(a.sentences)].sort((x, y) => x - y);
  const key = [...new Set(k.wrong)].sort((x, y) => x - y);
  const sentenceCorrect = sel.length === key.length && sel.every((v, i) => v === key[i]);
  const reasonCorrect = a.reason === k.reason;
  return {
    points: (sentenceCorrect ? 3 : 0) + (reasonCorrect ? 1 : 0),
    detail: { sentenceCorrect, reasonCorrect },
  };
}
