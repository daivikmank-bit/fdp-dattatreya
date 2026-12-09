import "server-only";
import { db } from "@/lib/supabase/admin";
import type { TeamRow } from "@/lib/auth/team-session";
import { eventById, roundsOf, publicEventState, type FullEvent } from "./data";
import { roundPhase, type RoundRow } from "./state";
import { simulateBots } from "./bots";
import { improvePrompt, MODEL_PROMPT, type Criterion } from "@/lib/scoring/round2-rubric";

export type Feedback = {
  points: number;
  correct?: boolean;
  detail?: unknown;
  key?: unknown;
  reveal?: unknown;
  extra?: unknown;
};

/** Visible to a team once they answered (instant mode) or once the round is revealed. */
export function buildFeedback(
  kind: string,
  sub: { answer: unknown; final_points: number; auto_detail: Record<string, unknown> | null },
  key: unknown,
  reveal: unknown,
): Feedback {
  const fb: Feedback = { points: Number(sub.final_points), detail: sub.auto_detail, key, reveal };
  if (kind === "prompt" && sub.auto_detail?.scores) {
    fb.extra = {
      improved: improvePrompt((sub.answer as { text: string }).text, sub.auto_detail.scores as Record<Criterion, number>),
      modelPrompt: MODEL_PROMPT,
    };
  }
  if (kind === "human_or_ai") fb.correct = Number(sub.final_points) > 0;
  return fb;
}

export async function questionsFor(roundNo: number) {
  const { data, error } = await db()
    .from("questions")
    .select("id, position, kind, content, max_points")
    .eq("round_no", roundNo)
    .eq("active", true)
    .order("position");
  if (error) throw error;
  return data ?? [];
}

export async function playState(team: TeamRow, now: number) {
  const ev: FullEvent = await eventById(team.event_id);
  const rounds: RoundRow[] = await roundsOf(ev.id);
  await simulateBots(ev, rounds, now);
  const base = publicEventState(ev, rounds, now);
  const cur = rounds.find((r) => r.round_no === ev.current_round);
  const phase = roundPhase(cur, now);

  const [scoresRes, doneRes] = await Promise.all([
    db().from("team_round_scores").select("round_no, points").eq("team_id", team.id),
    db().from("round_completions").select("round_no").eq("team_id", team.id),
  ]);
  const roundScores = [1, 2, 3, 4, 5].map(
    (n) => Number((scoresRes.data ?? []).find((s) => s.round_no === n)?.points ?? 0),
  );
  const completedRounds = (doneRes.data ?? []).map((d) => d.round_no as number);

  let questions: Awaited<ReturnType<typeof questionsFor>> = [];
  const answers: Record<string, { answer: unknown; submittedAt: string; feedback: Feedback | null }> = {};
  let bonus: { kind: string; points: number }[] = [];

  const visible = cur && ["open", "paused", "timeup", "closed", "revealed"].includes(phase);
  if (cur && visible) {
    questions = await questionsFor(cur.round_no);
    const { data: subs } = await db()
      .from("submissions")
      .select("question_id, answer, submitted_at, final_points, auto_detail")
      .eq("team_id", team.id)
      .eq("round_no", cur.round_no);
    const showFeedback = ev.reveal_mode === "instant" || cur.status === "revealed";
    const answered = (subs ?? []).map((s) => s.question_id);
    // Reveal: keys for answered questions (instant mode), or all of them once the round is revealed.
    const keyIds = cur.status === "revealed" ? questions.map((q) => q.id) : showFeedback ? answered : [];
    const { data: keys } = keyIds.length
      ? await db().from("answer_keys").select("question_id, key, reveal").in("question_id", keyIds)
      : { data: [] };
    const keyMap = new Map((keys ?? []).map((k) => [k.question_id, k]));
    for (const s of subs ?? []) {
      const q = questions.find((x) => x.id === s.question_id);
      const k = keyMap.get(s.question_id);
      answers[s.question_id] = {
        answer: s.answer,
        submittedAt: s.submitted_at,
        feedback: showFeedback && q && k ? buildFeedback(q.kind, s, k.key, k.reveal) : null,
      };
    }
    if (cur.status === "revealed") {
      // unanswered questions still get their reveal
      for (const q of questions) {
        if (!answers[q.id] && keyMap.get(q.id)) {
          answers[q.id] = { answer: null, submittedAt: "", feedback: { points: 0, key: keyMap.get(q.id)!.key, reveal: keyMap.get(q.id)!.reveal } };
        }
      }
    }
    const { data: adj } = await db()
      .from("round_adjustments")
      .select("kind, points")
      .eq("team_id", team.id)
      .eq("round_no", cur.round_no);
    bonus = (adj ?? []).map((a) => ({ kind: a.kind, points: Number(a.points) }));
  }

  // Tie-break, if this team is in an open one
  const { data: tb } = await db()
    .from("tiebreaks")
    .select("id, question_id, opens_at, closes_at, status, team_ids")
    .eq("event_id", ev.id)
    .eq("status", "open")
    .contains("team_ids", [team.id])
    .maybeSingle();
  let tiebreak = null;
  if (tb) {
    const [{ data: q }, { data: mine }] = await Promise.all([
      db().from("questions").select("id, content").eq("id", tb.question_id).single(),
      db().from("tiebreak_responses").select("answer").eq("tiebreak_id", tb.id).eq("team_id", team.id).maybeSingle(),
    ]);
    tiebreak = { id: tb.id, opensAt: tb.opens_at, closesAt: tb.closes_at, content: q?.content, answered: !!mine };
  }

  // After Round 1 closes: how many teams chose "Cannot determine" at least once.
  let cannotTeams: number | null = null;
  if (cur?.round_no === 1 && (phase === "timeup" || phase === "closed" || phase === "revealed")) {
    const { data } = await db().from("submissions").select("team_id").eq("event_id", ev.id).eq("round_no", 1).eq("answer->>choice", "cannot");
    cannotTeams = new Set((data ?? []).map((d) => d.team_id)).size;
  }

  return {
    ...base,
    cannotTeams,
    team: { id: team.id, name: team.name },
    roundScores,
    completedRounds,
    questions,
    answers,
    bonus,
    tiebreak,
  };
}
