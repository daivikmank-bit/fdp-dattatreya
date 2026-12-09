import { z } from "zod";
import type { QuestionKind } from "./types";

const id = z.string().min(1).max(40);

export const answerSchemas = {
  human_or_ai: z.object({ choice: z.enum(["human", "ai", "cannot"]), confidence: z.enum(["low", "mid", "high"]) }),
  prompt: z.object({ text: z.string().max(500) }),
  catch_error: z.object({ sentences: z.array(z.number().int().min(0).max(10)).min(1).max(3), reason: id }),
  collab: z.object({
    card: z.enum(["A", "B", "C"]),
    justification: id,
    risks: z.array(id).max(10),
    note: z.string().max(280).optional(),
  }),
  ethics: z.object({ verdict: z.enum(["accept", "reject", "accept_conditions"]), justification: id }),
  tiebreak: z.union([z.object({ value: z.number().finite() }), z.object({ choice: id })]),
} satisfies Record<QuestionKind, z.ZodType>;

export const submitBody = z.object({ questionId: id, answer: z.unknown() });
