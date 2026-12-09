import { describe, expect, it } from "vitest";
import { scoreR1, speedBonus, calibration } from "@/lib/scoring/round1";
import { rubric, scoreR2, MODEL_PROMPT, improvePrompt, totalFromSliders } from "@/lib/scoring/round2-rubric";
import { scoreR3 } from "@/lib/scoring/round3";
import { scoreR4 } from "@/lib/scoring/round4";
import { scoreR5 } from "@/lib/scoring/round5";
import { rankTiebreak } from "@/lib/scoring/tiebreak";

describe("Round 1", () => {
  it.each([
    ["human", "human", undefined, 2],
    ["ai", "human", undefined, 0],
    ["cannot", "ai", undefined, 0],
    ["cannot", "ai", ["cannot"], 2],
  ] as const)("choice %s vs truth %s -> %i", (choice, truth, alsoAccept, pts) => {
    expect(scoreR1({ choice, confidence: "mid" }, { truth, alsoAccept: alsoAccept as string[] | undefined }).points).toBe(pts);
  });

  it.each([
    [8, 120_000, 240_000, 4],
    [8, 119_999, 240_000, 2],
    [5, 60_000, 240_000, 2],
    [5, 59_999, 240_000, 0],
    [4, 239_000, 240_000, 0],
    [8, 0, 0, 0],
  ])("speed bonus correct=%i left=%i -> %i", (c, left, dur, pts) => {
    expect(speedBonus(c, left, dur)).toBe(pts);
  });

  it("calibration counts", () => {
    const c = calibration([
      { confidence: "high", correct: true },
      { confidence: "high", correct: false },
      { confidence: "low", correct: true },
    ]);
    expect(c.high).toEqual({ n: 2, right: 1 });
    expect(c.low).toEqual({ n: 1, right: 1 });
  });
});

describe("Round 2 rubric", () => {
  it("model prompt scores full marks on every criterion", () => {
    const r = rubric(MODEL_PROMPT);
    expect(r.scores).toEqual({ context: 4, role: 4, task: 4, constraints: 4, format: 4 });
  });
  it("counts with long qualifiers still count as constraints", () => {
    expect(rubric("include three quick check-for-understanding questions").matches.some((m) => m.criterion === "constraints" && /three/.test(m.phrase))).toBe(true);
  });
  it("model prompt scores >= 18", () => {
    const r = rubric(MODEL_PROMPT);
    expect(r.total).toBeGreaterThanOrEqual(18);
  });
  it('"explain linked lists" scores <= 4', () => {
    expect(scoreR2({ text: "explain linked lists" }).points).toBeLessThanOrEqual(4);
  });
  it("empty prompt scores 0", () => {
    expect(rubric("").total).toBe(0);
  });
  it("long but vague prompt stays low", () => {
    expect(rubric("Please tell me everything about this topic so that I can understand it well, thanks a lot").total).toBeLessThanOrEqual(4);
  });
  it("each criterion capped at 4", () => {
    const r = rubric("Lesson plan table steps sections bullet structured timeline headings numbered format for a class about lists");
    expect(r.scores.format).toBe(4);
  });
  it("records matched phrases for highlighting", () => {
    const r = rubric("You are an expert professor. Create a lesson on linked lists for first-year students.");
    expect(r.matches.some((m) => m.criterion === "role" && /you are/i.test(m.phrase))).toBe(true);
  });
  it("improvePrompt suggests only weak criteria", () => {
    const r = rubric("You are an experienced professor teaching linked lists.");
    const imp = improvePrompt("You are an experienced professor teaching linked lists.", r.scores);
    expect(imp.additions.map((a) => a.criterion)).not.toContain("role");
    expect(imp.additions.map((a) => a.criterion)).toContain("format");
  });
  it("sliders clamp to 0..4", () => {
    expect(totalFromSliders({ context: 9, role: -2, task: 3, constraints: 2.6, format: 4 })).toBe(4 + 0 + 3 + 3 + 4);
  });
});

describe("Round 3", () => {
  const key = { wrong: [1], reason: "b" };
  it.each([
    [[1], "b", 4],
    [[1], "a", 3],
    [[0], "b", 1],
    [[0, 1], "b", 1],
    [[], "c", 0],
  ])("sentences %j reason %s -> %i", (s, r, pts) => {
    expect(scoreR3({ sentences: s, reason: r }, key).points).toBe(pts);
  });
});

describe("Round 4", () => {
  const key = { card: "C" as const, justification: "j2", validRisks: ["privacy", "fabricated"] };
  it.each([
    [{ card: "C", justification: "j2", risks: ["privacy"] }, 6],
    [{ card: "C", justification: "j2", risks: ["privacy", "always_best"] }, 5],
    [{ card: "C", justification: "j1", risks: [] }, 3],
    [{ card: "A", justification: "j2", risks: ["fabricated"] }, 3],
  ] as const)("%j -> %i", (a, pts) => {
    expect(scoreR4({ ...a, risks: [...a.risks] }, key).points).toBe(pts);
  });
});

describe("Round 5", () => {
  const key = { verdict: "reject" as const, justification: "j1" };
  it("both correct", () => expect(scoreR5({ verdict: "reject", justification: "j1" }, key).points).toBe(4));
  it("verdict only", () => expect(scoreR5({ verdict: "reject", justification: "j3" }, key).points).toBe(2));
  it("justification only", () => expect(scoreR5({ verdict: "accept", justification: "j1" }, key).points).toBe(2));
  it("neither", () => expect(scoreR5({ verdict: "accept_conditions", justification: "j2" }, key).points).toBe(0));
});

describe("Tie-break", () => {
  it("closest number wins, earliest breaks ties", () => {
    const r = rankTiebreak({ mode: "number", value: 1956 }, [
      { teamId: "a", answer: { value: 1960 }, submittedAtMs: 1 },
      { teamId: "b", answer: { value: 1952 }, submittedAtMs: 2 },
      { teamId: "c", answer: { value: 1956 }, submittedAtMs: 3 },
    ]);
    expect(r.map((x) => x.teamId)).toEqual(["c", "a", "b"]);
    expect(r[0].isCorrect).toBe(true);
  });
  it("correct choice first, then earliest", () => {
    const r = rankTiebreak({ mode: "choice", choice: "x" }, [
      { teamId: "a", answer: { choice: "y" }, submittedAtMs: 1 },
      { teamId: "b", answer: { choice: "x" }, submittedAtMs: 5 },
      { teamId: "c", answer: { choice: "x" }, submittedAtMs: 3 },
    ]);
    expect(r.map((x) => x.teamId)).toEqual(["c", "b", "a"]);
  });
});

import { toCsv, csvCell } from "@/lib/csv";
import { teamNameProblem } from "@/lib/names";

describe("CSV", () => {
  it("escapes quotes, commas and newlines", () => {
    expect(csvCell('a,"b"')).toBe('"a,""b"""');
    expect(csvCell("x\ny")).toBe('"x\ny"');
  });
  it("blocks formula injection", () => {
    expect(csvCell("=SUM(A1)")).toBe("'=SUM(A1)");
    expect(csvCell("-1")).toBe("'-1");
    expect(csvCell("@cmd")).toBe("'@cmd");
  });
  it("starts with a BOM and uses CRLF", () => {
    expect(toCsv(["a"], [[1]])).toBe("﻿a\r\n1\r\n");
  });
});

describe("team names", () => {
  it.each([
    ["AB", false],
    ["Neural Ninjas", true],
    ["x".repeat(25), false],
    ["<script>", false],
    ["Sh1t Team", false],
  ])("%s valid=%s", (n, ok) => expect(teamNameProblem(n) === null).toBe(ok));
});
