import type { NextRequest } from "next/server";
import { handle } from "@/lib/http";
import { HttpError, requireAdminApi } from "@/lib/auth/require-admin";
import { db } from "@/lib/supabase/admin";
import { eventById, leaderboard } from "@/lib/engine/data";
import { toCsv } from "@/lib/csv";
import { audit } from "@/lib/audit";

export const GET = handle(async (req: NextRequest, ctx: RouteContext<"/api/admin/events/[id]/export">) => {
  const email = await requireAdminApi();
  const { id } = await ctx.params;
  const params = new URL(req.url).searchParams;
  const type = params.get("type");
  const includeBots = params.get("bots") === "1";
  const ev = await eventById(id);
  let csv: string;

  if (type === "scores") {
    const rows = (await leaderboard(ev.id)).filter((r) => includeBots || !r.is_bot);
    csv = toCsv(
      ["position", "team", "captain_email", "r1", "r2", "r3", "r4", "r5", "total", "rounds_completed", "tiebreak_rank", "registered_at"],
      rows.map((r) => [r.position, r.name, r.captain_email, r.r1, r.r2, r.r3, r.r4, r.r5, r.total, r.rounds_completed, r.tiebreak_rank, r.created_at]),
    );
  } else if (type === "submissions") {
    const { data, error } = await db()
      .from("submissions")
      .select("round_no, question_id, answer, auto_points, override_points, final_points, override_reason, submitted_at, teams!inner(name, is_bot)")
      .eq("event_id", ev.id)
      .order("round_no")
      .order("submitted_at");
    if (error) throw error;
    const rows = (data ?? []).filter((s) => includeBots || !(s.teams as unknown as { is_bot: boolean }).is_bot);
    csv = toCsv(
      ["team", "round", "question", "answer", "auto_points", "override_points", "final_points", "override_reason", "submitted_at"],
      rows.map((s) => [
        (s.teams as unknown as { name: string }).name, s.round_no, s.question_id, s.answer, s.auto_points, s.override_points,
        s.final_points, s.override_reason, s.submitted_at,
      ]),
    );
  } else {
    throw new HttpError(400, "type must be scores or submissions");
  }

  await audit(ev.id, email, "export", { type });
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="ai-quest-${ev.code}-${type}.csv"`,
      "Cache-Control": "no-store",
    },
  });
});
