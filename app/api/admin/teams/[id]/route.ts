import type { NextRequest } from "next/server";
import { handle, json } from "@/lib/http";
import { HttpError, requireAdminApi } from "@/lib/auth/require-admin";
import { db } from "@/lib/supabase/admin";
import { eventById } from "@/lib/engine/data";
import { broadcast } from "@/lib/engine/broadcast";
import { audit } from "@/lib/audit";

export const DELETE = handle(async (_req: NextRequest, ctx: RouteContext<"/api/admin/teams/[id]">) => {
  const email = await requireAdminApi();
  const { id } = await ctx.params;
  const { data: team } = await db().from("teams").select("id, name, event_id").eq("id", id).maybeSingle();
  if (!team) throw new HttpError(404, "Team not found");
  const { error } = await db().from("teams").delete().eq("id", id);
  if (error) throw error;
  await audit(team.event_id, email, "remove_team", { team_id: id, name: team.name });
  const ev = await eventById(team.event_id);
  await broadcast(ev.code, "event");
  return json({ ok: true });
}, { mutating: true });
