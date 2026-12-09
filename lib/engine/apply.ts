import "server-only";
import { db } from "@/lib/supabase/admin";
import type { Transition } from "./state";

/** Writes a state-machine Transition to the DB (shared by the admin control route and demo auto-advance). */
export async function applyTransition(eventId: string, t: Transition) {
  if (t.resetRound) {
    const n = t.resetRound;
    const { data: teamIds } = await db().from("teams").select("id").eq("event_id", eventId);
    const ids = (teamIds ?? []).map((x) => x.id);
    const results = await Promise.all([
      db().from("submissions").delete().eq("event_id", eventId).eq("round_no", n),
      ids.length ? db().from("round_adjustments").delete().eq("round_no", n).in("team_id", ids) : null,
      ids.length ? db().from("round_completions").delete().eq("round_no", n).in("team_id", ids) : null,
    ]);
    for (const r of results) if (r?.error) throw r.error;
  }
  if (t.round) {
    const { error } = await db().from("rounds").update(t.round.patch).eq("event_id", eventId).eq("round_no", t.round.round_no);
    if (error) throw error;
  }
  if (t.event) {
    const { error } = await db().from("events").update(t.event).eq("id", eventId);
    if (error) throw error;
  }
}
