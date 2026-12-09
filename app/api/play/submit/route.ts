import { handle, json, body } from "@/lib/http";
import { HttpError } from "@/lib/auth/require-admin";
import { requireTeam } from "@/lib/auth/team-session";
import { db } from "@/lib/supabase/admin";
import { answerSchemas, submitBody } from "@/lib/content/schemas";
import type { QuestionKind } from "@/lib/content/types";
import { eventById, roundsOf } from "@/lib/engine/data";
import { acceptsSubmissions } from "@/lib/engine/state";
import { buildFeedback } from "@/lib/engine/play";
import { broadcast } from "@/lib/engine/broadcast";
import { scorers } from "@/lib/scoring";
import { llmEnabled, scoreR2Llm } from "@/lib/scoring/round2-llm";
import { rateLimit } from "@/lib/rate-limit";

const GRACE = Number(process.env.SUBMIT_GRACE_MS ?? 2000);

// Pipeline: imp-plan.md §6.2
export const POST = handle(async (req: Request) => {
  const now = Date.now();
  const team = await requireTeam();
  if (!rateLimit(`submit:${team.id}`, 20, 10_000)) throw new HttpError(429, "Slow down");

  const { questionId, answer: raw } = submitBody.parse(await body(req));

  // These lookups are independent: run them together (one database round trip instead of four).
  const [{ data: q }, ev, rounds, { data: k }] = await Promise.all([
    db().from("questions").select("id, round_no, kind, max_points, active").eq("id", questionId).maybeSingle(),
    eventById(team.event_id),
    roundsOf(team.event_id),
    db().from("answer_keys").select("key, reveal").eq("question_id", questionId).maybeSingle(),
  ]);
  if (!q || !q.active || q.kind === "tiebreak") throw new HttpError(404, "Unknown question");
  const answer = answerSchemas[q.kind as Exclude<QuestionKind, "tiebreak">].parse(raw);

  if (ev.status !== "running") throw new HttpError(409, ev.status === "paused" ? "Paused by facilitator" : "Event is not running");
  if (q.round_no !== ev.current_round) throw new HttpError(409, "That question is not in the current round");
  const round = rounds.find((r) => r.round_no === ev.current_round);
  if (!acceptsSubmissions(round, now, GRACE)) throw new HttpError(409, "Time's up");
  if (!k) throw new HttpError(500, "Missing answer key");
  // Round 2 can use the optional AI grader; it falls back to the heuristic on its own.
  const scored = q.kind === "prompt" && llmEnabled()
    ? await scoreR2Llm(answer as { text: string })
    : scorers[q.kind as Exclude<QuestionKind, "tiebreak">](answer, k.key);
  const points = Math.max(0, Math.min(Number(q.max_points), scored.points));

  // on conflict do nothing: a question is scored once per team
  const { data: inserted, error } = await db()
    .from("submissions")
    .upsert(
      {
        event_id: ev.id,
        team_id: team.id,
        question_id: q.id,
        round_no: q.round_no,
        answer,
        submitted_at: new Date(now).toISOString(),
        auto_points: points,
        auto_detail: scored.detail ?? null,
      },
      { onConflict: "team_id,question_id", ignoreDuplicates: true },
    )
    .select("answer, final_points, auto_detail");
  if (error) throw error;

  let sub = inserted?.[0];
  const duplicate = !sub;
  if (!sub) {
    const { data } = await db()
      .from("submissions").select("answer, final_points, auto_detail").eq("team_id", team.id).eq("question_id", q.id).single();
    sub = data!;
  }

  void broadcast(ev.code, "leaderboard", { throttle: true });

  if (ev.reveal_mode !== "instant") return json({ locked: true, duplicate });
  return json({ duplicate, feedback: buildFeedback(q.kind, sub, k.key, k.reveal) });
}, { mutating: true });
