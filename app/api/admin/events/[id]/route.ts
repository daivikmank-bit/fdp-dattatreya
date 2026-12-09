import type { NextRequest } from "next/server";
import { handle, json } from "@/lib/http";
import { requireAdminApi } from "@/lib/auth/require-admin";
import { db } from "@/lib/supabase/admin";
import { eventById, roundsOf, publicEventState, leaderboard, completedTeams, publicLeaderboard } from "@/lib/engine/data";
import { questionsFor } from "@/lib/engine/play";
import { simulateBots } from "@/lib/engine/bots";

/** Everything the control room needs in one call. */
export const GET = handle(async (_req: NextRequest, ctx: RouteContext<"/api/admin/events/[id]">) => {
  await requireAdminApi();
  const { id } = await ctx.params;
  const ev = await eventById(id);
  const now = Date.now();
  const rounds = await roundsOf(ev.id);
  await simulateBots(ev, rounds, now);
  const [rows, done, teamsRes] = await Promise.all([
    leaderboard(ev.id),
    completedTeams(ev.id, ev.current_round),
    db().from("teams").select("id, name, captain_email, is_bot, created_at, last_seen_at").eq("event_id", ev.id).order("created_at"),
  ]);

  let perQuestion: { id: string; position: number; answered: number }[] = [];
  const answeredByTeam = new Map<string, number>();
  let totalQuestions = 0;
  if (ev.current_round >= 1 && ev.current_round <= 5) {
    const [qs, { data: subs }] = await Promise.all([
      questionsFor(ev.current_round),
      db().from("submissions").select("team_id, question_id").eq("event_id", ev.id).eq("round_no", ev.current_round),
    ]);
    totalQuestions = qs.length;
    perQuestion = qs.map((q) => ({ id: q.id, position: q.position, answered: (subs ?? []).filter((s) => s.question_id === q.id).length }));
    (subs ?? []).forEach((s) => answeredByTeam.set(s.team_id, (answeredByTeam.get(s.team_id) ?? 0) + 1));
  }

  // Round 1: how many teams chose "Cannot determine" per item, and whether it is accepted.
  let cannotStats: { questionId: string; position: number; count: number; accepted: boolean }[] = [];
  if (ev.current_round >= 1) {
    const [r1qs, { data: cannot }, { data: r1keys }] = await Promise.all([
      questionsFor(1),
      db().from("submissions").select("question_id").eq("event_id", ev.id).eq("round_no", 1).eq("answer->>choice", "cannot"),
      db().from("answer_keys").select("question_id, key").like("question_id", "r1q%"),
    ]);
    cannotStats = r1qs.map((q) => ({
      questionId: q.id,
      position: q.position,
      count: (cannot ?? []).filter((c) => c.question_id === q.id).length,
      accepted: !!((r1keys ?? []).find((k) => k.question_id === q.id)?.key as { alsoAccept?: string[] } | undefined)?.alsoAccept?.includes("cannot"),
    }));
  }

  const { data: tiebreaks } = await db()
    .from("tiebreaks").select("id, question_id, team_ids, opens_at, closes_at, status").eq("event_id", ev.id).order("opens_at");

  return json({
    ...publicEventState(ev, rounds, now),
    rounds,
    teams: (teamsRes.data ?? []).map((t) => ({
      ...t,
      online: !!t.last_seen_at && now - Date.parse(t.last_seen_at) < 30_000,
      answered: answeredByTeam.get(t.id) ?? 0,
      completed: done.has(t.id),
    })),
    totalQuestions,
    perQuestion,
    leaderboard: publicLeaderboard(rows, ev.current_round, ev.status === "finished", done),
    tiebreaks: tiebreaks ?? [],
    cannotStats,
  });
});
