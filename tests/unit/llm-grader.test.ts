import { describe, expect, it } from "vitest";
import { parseLlmGrade } from "@/lib/scoring/round2-llm-parse";

describe("parseLlmGrade", () => {
  it("reads a clean JSON reply", () => {
    const r = parseLlmGrade('{"context":3,"role":4,"task":2,"constraints":1,"format":0,"rationale":"Add a format."}');
    expect(r).toEqual({ scores: { context: 3, role: 4, task: 2, constraints: 1, format: 0 }, rationale: "Add a format." });
  });
  it("finds JSON inside a fenced reply and clamps scores to 0–4", () => {
    const r = parseLlmGrade('```json\n{"context":9,"role":-2,"task":2.6,"constraints":"3","format":4}\n```');
    expect(r?.scores).toEqual({ context: 4, role: 0, task: 3, constraints: 3, format: 4 });
    expect(r?.rationale).toBe("");
  });
  it("rejects a reply that is missing a criterion or is not JSON", () => {
    expect(parseLlmGrade('{"context":3,"role":4,"task":2,"constraints":1}')).toBeNull();
    expect(parseLlmGrade("I think this prompt is great")).toBeNull();
    expect(parseLlmGrade("{not json}")).toBeNull();
  });
});
