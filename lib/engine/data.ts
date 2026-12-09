import "server-only";
import { db } from "@/lib/supabase/admin";
import { HttpError } from "@/lib/auth/require-admin";
import { ROUNDS, type RoundNo } from "@/lib/content/types";
import { newEventCode } from "@/lib/names";
import { roundPhase, type EventRow, type RoundRow } from "./state";

export type FullEvent = EventRow & {
  code: string;
  name: string;
  is_demo: boolean;
  reveal_mode: "instant" | "end_of_round";
  created_at: string;
  created_by: string | null;
};

const EVENT_COLS = "id, code, name, status, current_round, is_demo, reveal_mode, winners_announced_at, created_at, created_by";
const ROUND_COLS = "round_no, status, duration_s, opens_at, closes_at, paused_at";

export async function eventByCode(code: string): Promise<FullEvent> {
  const { data } = await db().from("events").select(EVENT_COLS).eq("code", code.toUpperCase()).maybeSingle();
  if (!data) throw new HttpError(404, "Event not found");
  return data as FullEvent;
}

export async function eventById(id: string): Promise<FullEvent> {
  const { data } = await db().from("events").select(EVENT_COLS).eq("id", id).maybeSingle();
  if (!data) throw new HttpError(404, "Event not found");
  return data as FullEvent;
}

export async function roundsOf(eventId: string): Promise<RoundRow[]> {
  const { data, error } = await db().from("rounds").select(ROUND_COLS).eq("event_id", eventId).order("round_no");
  if (error) throw error;
  return (data ?? []) as RoundRow[];
}

export async function createEvent(opts: { name?: string; isDemo?: boolean; createdBy?: string | null; revealMode?: "instant" | "end_of_round" }) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = newEventCode();
    const { data, error } = await db()
      .from("events")
      .insert({ code, name: opts.name || "AI Quest 2026", is_demo: !!opts.isDemo, created_by: opts.createdBy ?? null, reveal_mode: opts.revealMode ?? "instant" })
      .select(EVENT_COLS)
      .single();
    if (error?.code === "23505") continue; // code collision
    if (error) throw error;
    const rounds = ([1, 2, 3, 4, 5] as RoundNo[]).map((n) => ({
      event_id: data.id, round_no: n, duration_s: ROUNDS[n].durationS, status: "locked",
    }));
    const r = await db().from("rounds").insert(rounds);
    if (r.error) throw r.error;
    return data as FullEvent;
  }
  throw new Error("Could not allocate an event code");
}

/** Public view of the event + current round (no questions, no answers). */
export function publicEventState(ev: FullEvent, rounds: RoundRow[], now: number) {
  const cur = rounds.find((r) => r.round_no === ev.current_round) ?? null;
  return {
    serverNow: now,
    event: {
      id: ev.id,
      code: ev.code,
      name: ev.name,
      status: ev.status,
      currentRound: ev.current_round,
      isDemo: ev.is_demo,
      // Solo demo from /demo: the player drives it, no facilitator.
      soloDemo: ev.is_demo && !ev.created_by,
      revealMode: ev.reveal_mode,
      winnersAnnounced: !!ev.winners_announced_at,
    },
    round: cur
      ? {
          no: cur.round_no,
          status: cur.status,
          phase: roundPhase(cur, now),
          durationS: cur.duration_s,
          opensAt: cur.opens_at,
          closesAt: cur.closes_at,
          pausedAt: cur.paused_at,
        }
      : null,
  };
}

export type LeaderRow = {
  team_id: string;
  name: string;
  r1: number; r2: number; r3: number; r4: number; r5: number;
  total: number;
  rounds_completed: number;
  tiebreak_rank: number | null;
  position: number;
  captain_email?: string | null;
  created_at?: string;
  is_bot?: boolean;
};

export async function leaderboard(eventId: string): Promise<LeaderRow[]> {
  const { data, error } = await db()
    .from("leaderboard")
    .select("team_id, name, r1, r2, r3, r4, r5, total, rounds_completed, tiebreak_rank, position, captain_email, created_at, is_bot")
    .eq("event_id", eventId)
    .order("position")
    .order("name");
  if (error) throw error;
  return (data ?? []).map((r) => ({
    ...r,
    r1: Number(r.r1), r2: Number(r.r2), r3: Number(r.r3), r4: Number(r.r4), r5: Number(r.r5),
    total: Number(r.total), rounds_completed: Number(r.rounds_completed), position: Number(r.position),
  })) as LeaderRow[];
}

/** Rows safe for the public: no emails. Adds a status label and TIE flags. */
export function publicLeaderboard(rows: LeaderRow[], currentRound: number, finished: boolean, doneThisRound: Set<string>) {
  const counts = new Map<number, number>();
  rows.forEach((r) => counts.set(r.position, (counts.get(r.position) ?? 0) + 1));
  return rows.map((r) => ({
    teamId: r.team_id,
    name: r.name,
    rounds: [r.r1, r.r2, r.r3, r.r4, r.r5],
    total: r.total,
    position: r.position,
    tie: (counts.get(r.position) ?? 0) > 1,
    status: finished
      ? "Finished"
      : currentRound >= 1 && currentRound <= 5
        ? doneThisRound.has(r.team_id)
          ? `R${currentRound} ✓`
          : `Playing R${currentRound}`
        : "Ready",
  }));
}

export async function completedTeams(eventId: string, roundNo: number): Promise<Set<string>> {
  if (roundNo < 1 || roundNo > 5) return new Set();
  const { data } = await db()
    .from("round_completions")
    .select("team_id, teams!inner(event_id)")
    .eq("round_no", roundNo)
    .eq("teams.event_id", eventId);
  return new Set((data ?? []).map((r) => r.team_id as string));
}

export async function publicLeaderboardFor(ev: FullEvent) {
  const [rows, done] = await Promise.all([leaderboard(ev.id), completedTeams(ev.id, ev.current_round)]);
  return publicLeaderboard(rows, ev.current_round, ev.status === "finished", done);
}
