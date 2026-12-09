import type { QuestionKind, ScoreResult } from "../content/types";
import { scoreR1 } from "./round1";
import { scoreR2 } from "./round2-rubric";
import { scoreR3 } from "./round3";
import { scoreR4 } from "./round4";
import { scoreR5 } from "./round5";

/* eslint-disable @typescript-eslint/no-explicit-any */
export const scorers: Record<Exclude<QuestionKind, "tiebreak">, (answer: any, key: any) => ScoreResult> = {
  human_or_ai: scoreR1,
  prompt: (a) => scoreR2(a),
  catch_error: scoreR3,
  collab: scoreR4,
  ethics: scoreR5,
};
