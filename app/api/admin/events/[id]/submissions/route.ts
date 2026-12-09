import type { NextRequest } from "next/server";
import { handle, json } from "@/lib/http";
import { HttpError, requireAdminApi } from "@/lib/auth/require-admin";
import { db } from "@/lib/supabase/admin";

export const GET = handle(async (req: NextRequest, ctx: RouteContext<"/api/admin/events/[id]/submissions">) => {
  await requireAdminApi();
  const { id } = await ctx.params;
  const round = Number(new URL(req.url).searchParams.get("round"));
  if (!(round >= 1 && round <= 5)) throw new HttpError(400, "round 1–5 required");

  const [{ data: subs, error }, { data: qs }, { data: teams }] = await Promise.all([
    db()
      .from("submissions")
      .select("id, team_id, question_id, answer, submitted_at, auto_points, auto_detail, override_points, override_by, override_reason, final_points")
      .eq("event_id", id)
      .eq("round_no", round)
      .order("submitted_at"),
    db().from("questions").select("id, position, kind, content, max_points").eq("round_no", round).eq("active", true).order("position"),
    db().from("teams").select("id, name").eq("event_id", id).order("name"),
  ]);
  if (error) throw error;
  const teamIds = (teams ?? []).map((t) => t.id);
  const { data: adjustments } = teamIds.length
    ? await db().from("round_adjustments").select("team_id, kind, points, set_by, reason").eq("round_no", round).in("team_id", teamIds)
    : { data: [] };
  return json({ submissions: subs, questions: qs, teams, adjustments });
});
