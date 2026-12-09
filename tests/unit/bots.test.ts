import { describe, expect, it } from "vitest";
import { BANK } from "@/supabase/content/bank";
import { answerTime, botAnswer, skillOf } from "@/lib/engine/bot-logic";
import { answerSchemas } from "@/lib/content/schemas";
import { scorers } from "@/lib/scoring";
import type { QuestionContent, QuestionKind } from "@/lib/content/types";

const bots = Array.from({ length: 40 }, (_, i) => `bot-${i}`);
const items = BANK.filter((b) => b.round_no >= 1 && b.active !== false);

describe("bots", () => {
  it("are deterministic", () => {
    const q = items[0];
    expect(botAnswer("b1", q.id, q.content, q.key)).toEqual(botAnswer("b1", q.id, q.content, q.key));
  });

  it("always produce answers that pass the submit schema", () => {
    for (const b of bots) for (const q of items) {
      const a = botAnswer(b, q.id, q.content as QuestionContent, q.key);
      expect(() => answerSchemas[q.kind as Exclude<QuestionKind, "tiebreak">].parse(a)).not.toThrow();
    }
  });

  it("average about 60% of available points", () => {
    let got = 0, max = 0;
    for (const b of bots) for (const q of items) {
      const a = botAnswer(b, q.id, q.content as QuestionContent, q.key);
      got += scorers[q.kind as Exclude<QuestionKind, "tiebreak">](a, q.key).points;
      max += q.max_points;
    }
    const ratio = got / max;
    expect(ratio).toBeGreaterThan(0.4);
    expect(ratio).toBeLessThan(0.75);
  });

  it("skills stay in 0.45–0.75", () => {
    for (const b of bots) {
      expect(skillOf(b)).toBeGreaterThanOrEqual(0.45);
      expect(skillOf(b)).toBeLessThan(0.75);
    }
  });

  it("answer inside the round, in question order on average", () => {
    const opens = 1_000_000, dur = 240_000;
    for (const b of bots) {
      const times = items.filter((q) => q.round_no === 1).map((q, i, arr) => answerTime(b, q.id, i, arr.length, opens, dur));
      times.forEach((t) => {
        expect(t).toBeGreaterThan(opens);
        expect(t).toBeLessThan(opens + dur);
      });
      expect(times[times.length - 1]).toBeGreaterThan(times[0]);
    }
  });
});
