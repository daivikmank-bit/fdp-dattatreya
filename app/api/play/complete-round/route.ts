import { z } from "zod";
import { handle, json, body } from "@/lib/http";
import { HttpError } from "@/lib/auth/require-admin";
import { requireTeam } from "@/lib/auth/team-session";
import { db } from "@/lib/supabase/admin";
import { eventById, roundsOf } from "@/lib/engine/data";
import { questionsFor } from "@/lib/engine/play";
import { broadcast } from "@/lib/engine/broadcast";
import { speedBonus } from "@/lib/scoring/round1";

const Body = z.object({ roundNo: z.number().int().min(1).max(5) });

export const POST = handle(async (req: Request) => {
  const team = await requireTeam();
  const { roundNo } = Body.parse(await body(req));
  const ev = await eventById(team.event_id);
  if (roundNo !== ev.current_round) throw new HttpError(409, "Not the current round");

  const { error } = await db()
    .from("round_completions")
    .upsert({ team_id: team.id, round_no: roundNo }, { onConflict: "team_id,round_no", ignoreDuplicates: true });
  if (error) throw error;

  let bonus = 0;
  if (roundNo === 1) {
    const [qs, { data: subs }, rounds] = await Promise.all([
      questionsFor(1),
      db().from("submissions").select("question_id, final_points, submitted_at").eq("team_id", team.id).eq("round_no", 1),
      roundsOf(ev.id),
    ]);
    const r = rounds.find((x) => x.round_no === 1);
    if (r?.opens_at && r.closes_at && subs && subs.length === qs.length) {
      const correct = subs.filter((s) => Number(s.final_points) > 0).length;
      const lastAt = Math.max(...subs.map((s) => Date.parse(s.submitted_at)));
      const closes = Date.parse(r.closes_at);
      const opens = Date.parse(r.opens_at);
      bonus = speedBonus(correct, closes - lastAt, closes - opens);
      await db()
        .from("round_adjustments")
        .upsert(
          { team_id: team.id, round_no: 1, kind: "speed_bonus", points: bonus, set_by: "system", reason: `${correct}/8 correct` },
          { onConflict: "team_id,round_no,kind", ignoreDuplicates: true },
        );
      const { data: stored } = await db()
        .from("round_adjustments").select("points").eq("team_id", team.id).eq("round_no", 1).eq("kind", "speed_bonus").single();
      bonus = Number(stored?.points ?? bonus);
    }
  }

  void broadcast(ev.code, "leaderboard", { throttle: true });
  return json({ ok: true, bonus });
}, { mutating: true });
