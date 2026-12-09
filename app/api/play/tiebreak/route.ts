import { z } from "zod";
import { handle, json, body } from "@/lib/http";
import { HttpError } from "@/lib/auth/require-admin";
import { requireTeam } from "@/lib/auth/team-session";
import { db } from "@/lib/supabase/admin";
import { answerSchemas } from "@/lib/content/schemas";
import { eventById } from "@/lib/engine/data";
import { broadcast } from "@/lib/engine/broadcast";

const GRACE = Number(process.env.SUBMIT_GRACE_MS ?? 2000);
const Body = z.object({ tiebreakId: z.string().uuid(), answer: answerSchemas.tiebreak });

export const POST = handle(async (req: Request) => {
  const now = Date.now();
  const team = await requireTeam();
  const b = Body.parse(await body(req));
  const { data: tb } = await db()
    .from("tiebreaks").select("id, event_id, team_ids, opens_at, closes_at, status").eq("id", b.tiebreakId).maybeSingle();
  if (!tb || tb.event_id !== team.event_id || !(tb.team_ids as string[]).includes(team.id)) throw new HttpError(404, "No tie-break for your team");
  if (tb.status !== "open" || now < Date.parse(tb.opens_at) || now > Date.parse(tb.closes_at) + GRACE) throw new HttpError(409, "Time's up");

  const { error } = await db()
    .from("tiebreak_responses")
    .upsert(
      { tiebreak_id: tb.id, team_id: team.id, answer: b.answer, submitted_at: new Date(now).toISOString() },
      { onConflict: "tiebreak_id,team_id", ignoreDuplicates: true },
    );
  if (error) throw error;
  const ev = await eventById(team.event_id);
  void broadcast(ev.code, "tiebreak", { throttle: true });
  return json({ ok: true });
}, { mutating: true });
