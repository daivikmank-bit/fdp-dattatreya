import { z } from "zod";
import bcrypt from "bcryptjs";
import { handle, json, body } from "@/lib/http";
import { HttpError } from "@/lib/auth/require-admin";
import { setTeamCookie } from "@/lib/auth/team-session";
import { getGoogleUser } from "@/lib/supabase/server";
import { db } from "@/lib/supabase/admin";
import { eventByCode } from "@/lib/engine/data";
import { audit } from "@/lib/audit";
import { normaliseTeamName } from "@/lib/names";
import { rateLimit } from "@/lib/rate-limit";

const Body = z.union([
  z.object({ code: z.string().min(4).max(8), name: z.string().max(60), pin: z.string().regex(/^\d{4}$/) }),
  z.object({ code: z.string().min(4).max(8), google: z.literal(true) }),
]);

const MAX_FAILS = 5;
const WINDOW_MS = 10 * 60_000;

export const POST = handle(async (req: Request) => {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (!rateLimit(`rejoin:${ip}`, 30, 60_000)) throw new HttpError(429, "Too many attempts, wait a minute");

  const b = Body.parse(await body(req));
  const ev = await eventByCode(b.code);

  if ("google" in b) {
    const user = await getGoogleUser();
    if (!user) throw new HttpError(401, "Sign in with Google first");
    const { data } = await db()
      .from("teams").select("id, name").eq("event_id", ev.id).eq("captain_user_id", user.id).maybeSingle();
    if (!data) throw new HttpError(404, "No team registered with this Google account");
    await setTeamCookie(data.id, ev.id);
    return json({ team: data });
  }

  const name = normaliseTeamName(b.name);
  const { data: team } = await db()
    .from("teams").select("id, name, pin_hash").eq("event_id", ev.id).ilike("name", name.replace(/[%_\\]/g, "\\$&")).maybeSingle();
  if (!team) throw new HttpError(404, "No team with that name in this event");

  // PIN attempts: 5 per team per 10 minutes, counted in the DB so it holds across instances.
  const since = new Date(Date.now() - WINDOW_MS).toISOString();
  const { count } = await db()
    .from("audit_log")
    .select("id", { count: "exact", head: true })
    .eq("action", "pin_fail")
    .eq("detail->>team_id", team.id)
    .gte("at", since);
  if ((count ?? 0) >= MAX_FAILS) throw new HttpError(429, "Too many wrong PINs. Ask the facilitator, or wait 10 minutes.");

  if (!(await bcrypt.compare(b.pin, team.pin_hash))) {
    await audit(ev.id, `ip:${ip}`, "pin_fail", { team_id: team.id });
    throw new HttpError(401, "Wrong PIN");
  }
  await setTeamCookie(team.id, ev.id);
  return json({ team: { id: team.id, name: team.name } });
}, { mutating: true });
