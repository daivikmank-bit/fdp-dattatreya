import type { NextRequest } from "next/server";
import { z } from "zod";
import { handle, json, body } from "@/lib/http";
import { HttpError, requireAdminApi } from "@/lib/auth/require-admin";
import { db } from "@/lib/supabase/admin";
import { eventById } from "@/lib/engine/data";
import { broadcast } from "@/lib/engine/broadcast";
import { audit } from "@/lib/audit";
import { scoreR1 } from "@/lib/scoring/round1";
import type { R1Answer, R1Key } from "@/lib/content/types";

const Body = z.object({ questionId: z.string().regex(/^r1q\d+$/), accept: z.boolean() });

/**
 * Round 1: also accept "Cannot determine" for one item (imp-plan §1), then re-score
 * every existing answer to that item. Answer keys are shared, so this applies to all events.
 */
export const POST = handle(async (req: NextRequest, ctx: RouteContext<"/api/admin/events/[id]/also-accept">) => {
  const email = await requireAdminApi();
  const { id } = await ctx.params;
  const { questionId, accept } = Body.parse(await body(req));
  const ev = await eventById(id);

  const { data: k } = await db().from("answer_keys").select("key").eq("question_id", questionId).maybeSingle();
  if (!k) throw new HttpError(404, "Unknown Round 1 item");
  const key = k.key as R1Key;
  const others = (key.alsoAccept ?? []).filter((x) => x !== "cannot");
  const newKey: R1Key = { ...key, alsoAccept: accept ? [...others, "cannot"] : others };
  const up = await db().from("answer_keys").update({ key: newKey }).eq("question_id", questionId);
  if (up.error) throw up.error;

  const { data: subs } = await db().from("submissions").select("id, answer, auto_detail").eq("question_id", questionId);
  let changed = 0;
  for (const s of subs ?? []) {
    const r = scoreR1(s.answer as R1Answer, newKey);
    const { error } = await db().from("submissions")
      .update({ auto_points: r.points, auto_detail: { ...((s.auto_detail as object) ?? {}), ...r.detail } })
      .eq("id", s.id);
    if (error) throw error;
    changed++;
  }
  await audit(ev.id, email, "also_accept_cannot", { questionId, accept, rescored: changed });
  await broadcast(ev.code, "leaderboard");
  return json({ ok: true, rescored: changed });
}, { mutating: true });
