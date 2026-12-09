import type { NextRequest } from "next/server";
import { z } from "zod";
import { handle, json, body } from "@/lib/http";
import { HttpError, requireAdminApi } from "@/lib/auth/require-admin";
import { db } from "@/lib/supabase/admin";
import { eventById, leaderboard } from "@/lib/engine/data";
import { broadcast } from "@/lib/engine/broadcast";
import { audit } from "@/lib/audit";
import { rankTiebreak } from "@/lib/scoring/tiebreak";
import type { TiebreakAnswer, TiebreakKey } from "@/lib/content/types";

const TB_SECONDS = 30;
const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("detect") }),
  z.object({ action: z.literal("start"), teamIds: z.array(z.string().uuid()).min(2), questionId: z.string() }),
  z.object({ action: z.literal("decide"), tiebreakId: z.string().uuid() }),
]);

export const POST = handle(async (req: NextRequest, ctx: RouteContext<"/api/admin/events/[id]/tiebreak">) => {
  const email = await requireAdminApi();
  const { id } = await ctx.params;
  const b = Body.parse(await body(req));
  const ev = await eventById(id);

  if (b.action === "detect") {
    // Teams with equal totals at positions 1–3 that a tie-break has not separated.
    const rows = (await leaderboard(ev.id)).filter((r) => !r.is_bot || ev.is_demo);
    const groups = new Map<number, typeof rows>();
    rows.filter((r) => r.position <= 3).forEach((r) => groups.set(r.position, [...(groups.get(r.position) ?? []), r]));
    const ties = [...groups.entries()]
      .filter(([, g]) => g.length > 1)
      .map(([position, g]) => ({ position, total: g[0].total, teams: g.map((t) => ({ id: t.team_id, name: t.name })) }));
    const { data: bank } = await db().from("questions").select("id, content").eq("round_no", 0).order("position");
    const { data: used } = await db().from("tiebreaks").select("question_id").eq("event_id", ev.id);
    return json({ ties, bank: bank ?? [], used: (used ?? []).map((u) => u.question_id) });
  }

  if (b.action === "start") {
    const { data: open } = await db().from("tiebreaks").select("id").eq("event_id", ev.id).eq("status", "open").maybeSingle();
    if (open) throw new HttpError(409, "Decide the open tie-break first");
    const { data: q } = await db().from("questions").select("id").eq("id", b.questionId).eq("round_no", 0).maybeSingle();
    if (!q) throw new HttpError(404, "Unknown tie-break question");
    const now = Date.now() + 3000;
    const { data, error } = await db()
      .from("tiebreaks")
      .insert({
        event_id: ev.id, question_id: b.questionId, team_ids: b.teamIds, status: "open",
        opens_at: new Date(now).toISOString(), closes_at: new Date(now + TB_SECONDS * 1000).toISOString(),
      })
      .select("id")
      .single();
    if (error) throw error;
    await audit(ev.id, email, "tiebreak_start", b);
    await broadcast(ev.code, "tiebreak");
    return json({ ok: true, id: data.id });
  }

  // decide
  const { data: tb } = await db().from("tiebreaks").select("id, question_id, team_ids, status").eq("id", b.tiebreakId).eq("event_id", ev.id).maybeSingle();
  if (!tb) throw new HttpError(404, "Tie-break not found");
  const [{ data: key }, { data: responses }] = await Promise.all([
    db().from("answer_keys").select("key").eq("question_id", tb.question_id).single(),
    db().from("tiebreak_responses").select("team_id, answer, submitted_at").eq("tiebreak_id", tb.id),
  ]);
  const ranked = rankTiebreak(
    key!.key as TiebreakKey,
    (responses ?? []).map((r) => ({ teamId: r.team_id, answer: r.answer as TiebreakAnswer, submittedAtMs: Date.parse(r.submitted_at) })),
  );
  for (const r of ranked) {
    await db().from("tiebreak_responses")
      .update({ rank: r.rank, is_correct: r.isCorrect, distance: r.distance })
      .eq("tiebreak_id", tb.id).eq("team_id", r.teamId);
  }
  // Teams that did not answer rank after everyone who did.
  const missing = (tb.team_ids as string[]).filter((t) => !ranked.some((r) => r.teamId === t));
  for (const t of missing) {
    await db().from("tiebreak_responses").upsert({ tiebreak_id: tb.id, team_id: t, answer: {}, rank: ranked.length + 1, is_correct: false });
  }
  await db().from("tiebreaks").update({ status: "decided" }).eq("id", tb.id);
  await audit(ev.id, email, "tiebreak_decide", { tiebreakId: tb.id, ranked: ranked.map((r) => [r.teamId, r.rank]) });
  await broadcast(ev.code, "leaderboard");
  return json({ ok: true, ranked, missing });
}, { mutating: true });
