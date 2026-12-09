import { CRITERIA, type Criterion } from "./round2-rubric";

/** Parses the model's JSON reply. Returns null unless all five criteria are present; scores are clamped to 0–4. */
export function parseLlmGrade(raw: string): { scores: Record<Criterion, number>; rationale: string } | null {
  const m = raw.match(/\{[\s\S]*\}/);
  if (!m) return null;
  let o: Record<string, unknown>;
  try {
    o = JSON.parse(m[0]);
  } catch {
    return null;
  }
  const scores = {} as Record<Criterion, number>;
  for (const c of CRITERIA) {
    const v = Number(o[c]);
    if (!Number.isFinite(v)) return null;
    scores[c] = Math.max(0, Math.min(4, Math.round(v)));
  }
  const rationale = typeof o.rationale === "string" ? o.rationale.slice(0, 400) : "";
  return { scores, rationale };
}
