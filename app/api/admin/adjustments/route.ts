import { z } from "zod";
import { handle, json, body } from "@/lib/http";
import { HttpError, requireAdminApi } from "@/lib/auth/require-admin";
import { db } from "@/lib/supabase/admin";
import { eventById } from "@/lib/engine/data";
import { broadcast } from "@/lib/engine/broadcast";
import { audit } from "@/lib/audit";

const Body = z.object({
  teamId: z.string().uuid(),
  roundNo: z.number().int().min(1).max(5),
  kind: z.enum(["quality", "manual"]),
  points: z.number().nullable(), // null removes it
  reason: z.string().max(300).optional(),
});

/** R4 quality mark (0–2) and manual +/- adjustments. */
export const PUT = handle(async (req: Request) => {
  const email = await requireAdminApi();
  const b = Body.parse(await body(req));
  if (b.kind === "quality" && b.points !== null && (b.roundNo !== 4 || b.points < 0 || b.points > 2)) {
    throw new HttpError(400, "Quality mark is 0–2, Round 4 only");
  }
  if (b.kind === "manual" && b.points !== null && Math.abs(b.points) > 20) throw new HttpError(400, "Manual adjustment is ±20 max");

  const { data: team } = await db().from("teams").select("id, event_id").eq("id", b.teamId).maybeSingle();
  if (!team) throw new HttpError(404, "Team not found");

  const q = db().from("round_adjustments");
  const { error } =
    b.points === null
      ? await q.delete().eq("team_id", b.teamId).eq("round_no", b.roundNo).eq("kind", b.kind)
      : await q.upsert({ team_id: b.teamId, round_no: b.roundNo, kind: b.kind, points: b.points, set_by: email, reason: b.reason ?? null });
  if (error) throw error;

  await audit(team.event_id, email, `adjust_${b.kind}`, b);
  const ev = await eventById(team.event_id);
  await broadcast(ev.code, "leaderboard");
  return json({ ok: true });
}, { mutating: true });
