import { describe, expect, it } from "vitest";
import { BANK } from "@/supabase/content/bank";
import type { R1Key, R3Content, R3Key, R4Content, R4Key, R5Content, R5Key, TiebreakContent, TiebreakKey } from "@/lib/content/types";

const active = (r: number) => BANK.filter((b) => b.round_no === r && b.active !== false);
const roundMax = (r: number) => active(r).reduce((a, b) => a + b.max_points, 0);

describe("question bank", () => {
  it("ids are unique", () => {
    expect(new Set(BANK.map((b) => b.id)).size).toBe(BANK.length);
  });

  it("round sizes and maxima match the plan", () => {
    expect(active(1)).toHaveLength(8);
    expect(roundMax(1) + 4).toBe(20); // + speed bonus
    expect(roundMax(2)).toBe(20);
    expect(active(3)).toHaveLength(5);
    expect(roundMax(3)).toBe(20);
    expect(roundMax(4) + 2).toBe(20); // + quality mark
    expect(roundMax(5)).toBe(20);
    expect(BANK.filter((b) => b.round_no === 0)).toHaveLength(6);
  });

  it("round 1 is 4 human and 4 AI", () => {
    const truths = active(1).map((b) => (b.key as R1Key).truth);
    expect(truths.filter((t) => t === "human")).toHaveLength(4);
  });

  it("round 3 keys point at real sentences/reasons, and the error moves", () => {
    const positions = new Set<number>();
    for (const b of BANK.filter((x) => x.round_no === 3)) {
      const c = b.content as R3Content, k = b.key as R3Key;
      k.wrong.forEach((w) => expect(w).toBeLessThan(c.sentences.length));
      expect(c.reasons.map((r) => r.id)).toContain(k.reason);
      positions.add(k.wrong[0]);
    }
    expect(positions.size).toBeGreaterThan(1);
  });

  it("round 4 keys reference real options, and 'always best' is a wrong justification", () => {
    for (const b of active(4)) {
      const c = b.content as R4Content, k = b.key as R4Key;
      expect(c.justifications.map((j) => j.id)).toContain(k.justification);
      k.validRisks.forEach((r) => expect(c.risks.map((x) => x.id)).toContain(r));
      const always = c.justifications.find((j) => /always the best/i.test(j.text));
      expect(always && always.id !== k.justification).toBe(true);
    }
  });

  it("round 5 keys reference real justifications", () => {
    for (const b of active(5)) {
      expect((b.content as R5Content).justifications.map((j) => j.id)).toContain((b.key as R5Key).justification);
    }
  });

  it("tie-breakers have matching modes", () => {
    for (const b of BANK.filter((x) => x.round_no === 0)) {
      const c = b.content as TiebreakContent, k = b.key as TiebreakKey;
      expect(c.mode).toBe(k.mode);
      if (c.mode === "choice" && k.mode === "choice") expect(c.options.map((o) => o.id)).toContain(k.choice);
    }
  });

  it("content never contains keys", () => {
    for (const b of BANK) {
      const s = JSON.stringify(b.content);
      expect(s).not.toMatch(/"(truth|wrong|validRisks|verdict)"/);
    }
  });

  it("image file names do not reveal the answer", () => {
    for (const b of active(1)) {
      const m = (b.content as { media: { type: string; src?: string } }).media;
      if (m.type === "image") expect(m.src).toMatch(/^r1-[a-h]\.webp$/);
    }
  });
});
