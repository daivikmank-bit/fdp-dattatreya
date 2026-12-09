import "server-only";
import bcrypt from "bcryptjs";
import { db } from "@/lib/supabase/admin";
import type { QuestionContent, QuestionKind } from "@/lib/content/types";
import { scorers } from "@/lib/scoring";
import { speedBonus } from "@/lib/scoring/round1";
import { questionsFor } from "./play";
import { BOT_NAMES, answerTime, botAnswer } from "./bot-logic";
import type { FullEvent } from "./data";
import type { RoundRow } from "./state";

const lastRun = new Map<string, number>();
const THROTTLE_MS = 1500;

/** Adds `count` bot teams to a demo event. Names that are taken are skipped. */
export async function addBots(eventId: string, count: number) {
  const { data: existing } = await db().from("teams").select("name").eq("event_id", eventId);
  const taken = new Set((existing ?? []).map((t) => t.name.toLowerCase()));
  const names = BOT_NAMES.filter((n) => !taken.has(n.toLowerCase())).slice(0, count);
  if (!names.length) return 0;
  // Bots never log in: their PIN hash is of a random value nobody knows.
  const pin_hash = await bcrypt.hash(crypto.randomUUID(), 4);
  const { error } = await db().from("teams").insert(names.map((name) => ({ event_id: eventId, name, pin_hash, is_bot: true })));
  if (error) throw error;
  return names.length;
}

/**
 * Lazily plays the bots of a demo event: inserts every bot answer whose scheduled
 * time has passed. Called from state/leaderboard reads, throttled per event.
 * Idempotent (unique team+question), so concurrent calls are harmless.
 */
export async function simulateBots(ev: FullEvent, rounds: RoundRow[], now: number, opts: { finishRound?: boolean } = {}) {
  if (!ev.is_demo) return;
  if (!opts.finishRound && now - (lastRun.get(ev.id) ?? 0) < THROTTLE_MS) return;
  lastRun.set(ev.id, now);

  const cur = rounds.find((r) => r.round_no === ev.current_round);
  if (!cur?.opens_at || !cur.closes_at || cur.status === "locked" || cur.status === "intro") return;

  const { data: bots } = await db().from("teams").select("id").eq("event_id", ev.id).eq("is_bot", true);
  if (!bots?.length) return;

  const opens = Date.parse(cur.opens_at);
  const closes = Date.parse(cur.closes_at);
  // finishRound: the solo player ended the round early, so let bots answer everything they would have.
  const until = opts.finishRound ? closes : Math.min(now, closes);
  if (until < opens) return;

  const qs = await questionsFor(cur.round_no);
  const [{ data: keys }, { data: subs }] = await Promise.all([
    db().from("answer_keys").select("question_id, key").in("question_id", qs.map((q) => q.id)),
    db().from("submissions").select("team_id, question_id, submitted_at, final_points").eq("event_id", ev.id).eq("round_no", cur.round_no)
      .in("team_id", bots.map((b) => b.id)),
  ]);
  const keyOf = new Map((keys ?? []).map((k) => [k.question_id, k.key]));
  const have = new Set((subs ?? []).map((s) => `${s.team_id}:${s.question_id}`));

  const rows: Record<string, unknown>[] = [];
  for (const bot of bots) {
    qs.forEach((q, i) => {
      if (have.has(`${bot.id}:${q.id}`)) return;
      const t = answerTime(bot.id, q.id, i, qs.length, opens, cur.duration_s * 1000);
      if (t > until) return;
      const answer = botAnswer(bot.id, q.id, q.content as QuestionContent, keyOf.get(q.id));
      if (!answer) return;
      const scored = scorers[q.kind as Exclude<QuestionKind, "tiebreak">](answer, keyOf.get(q.id));
      rows.push({
        event_id: ev.id, team_id: bot.id, question_id: q.id, round_no: cur.round_no, answer,
        submitted_at: new Date(t).toISOString(),
        auto_points: Math.max(0, Math.min(Number(q.max_points), scored.points)),
        auto_detail: { ...(scored.detail ?? {}), bot: true },
      });
    });
  }
  if (rows.length) {
    const { error } = await db().from("submissions").upsert(rows, { onConflict: "team_id,question_id", ignoreDuplicates: true });
    if (error) throw error;
  }

  // Bots that have answered everything complete the round (R1 also earns its speed bonus).
  const all = [...(subs ?? []), ...rows.map((r) => ({ team_id: r.team_id as string, submitted_at: r.submitted_at as string, final_points: r.auto_points as number }))];
  for (const bot of bots) {
    const mine = all.filter((s) => s.team_id === bot.id);
    if (mine.length !== qs.length) continue;
    await db().from("round_completions").upsert({ team_id: bot.id, round_no: cur.round_no }, { onConflict: "team_id,round_no", ignoreDuplicates: true });
    if (cur.round_no === 1) {
      const correct = mine.filter((s) => Number(s.final_points) > 0).length;
      const lastAt = Math.max(...mine.map((s) => Date.parse(s.submitted_at)));
      const points = speedBonus(correct, closes - lastAt, closes - opens);
      await db().from("round_adjustments").upsert(
        { team_id: bot.id, round_no: 1, kind: "speed_bonus", points, set_by: "system", reason: `${correct}/8 correct (bot)` },
        { onConflict: "team_id,round_no,kind", ignoreDuplicates: true },
      );
    }
  }
}
