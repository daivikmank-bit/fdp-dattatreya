import type { NextRequest } from "next/server";
import { z } from "zod";
import { handle, json, body } from "@/lib/http";
import { HttpError, requireAdminApi } from "@/lib/auth/require-admin";
import { db } from "@/lib/supabase/admin";
import { eventById } from "@/lib/engine/data";
import { broadcast } from "@/lib/engine/broadcast";
import { audit } from "@/lib/audit";
import { CRITERIA, totalFromSliders } from "@/lib/scoring/round2-rubric";

const Sliders = z.object(Object.fromEntries(CRITERIA.map((c) => [c, z.number().min(0).max(4)])) as Record<(typeof CRITERIA)[number], z.ZodNumber>);
const Body = z.object({
  points: z.number().nullable().optional(), // null clears the override
  sliders: Sliders.optional(),
  reason: z.string().min(1).max(300),
});

export const PATCH = handle(async (req: NextRequest, ctx: RouteContext<"/api/admin/submissions/[id]">) => {
  const email = await requireAdminApi();
  const { id } = await ctx.params;
  const b = Body.parse(await body(req));

  const { data: sub } = await db()
    .from("submissions").select("id, event_id, question_id, auto_detail, auto_points, override_points, questions(max_points)").eq("id", id).maybeSingle();
  if (!sub) throw new HttpError(404, "Submission not found");
  const max = Number((sub.questions as unknown as { max_points: number }).max_points);

  let points: number | null = b.points ?? null;
  const detail = { ...((sub.auto_detail as object) ?? {}) } as Record<string, unknown>;
  if (b.sliders) {
    points = totalFromSliders(b.sliders);
    detail.override_sliders = b.sliders;
  }
  if (points !== null) points = Math.max(0, Math.min(max, points));

  const { error } = await db()
    .from("submissions")
    .update({ override_points: points, override_by: points === null ? null : email, override_reason: points === null ? null : b.reason, auto_detail: detail })
    .eq("id", id);
  if (error) throw error;

  await audit(sub.event_id, email, "override", { submission: id, from: sub.override_points ?? sub.auto_points, to: points, reason: b.reason });
  const ev = await eventById(sub.event_id);
  await broadcast(ev.code, "leaderboard");
  return json({ ok: true, points });
}, { mutating: true });
