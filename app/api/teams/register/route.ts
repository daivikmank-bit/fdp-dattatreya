import { z } from "zod";
import bcrypt from "bcryptjs";
import { handle, json, body } from "@/lib/http";
import { HttpError } from "@/lib/auth/require-admin";
import { setTeamCookie } from "@/lib/auth/team-session";
import { getGoogleUser } from "@/lib/supabase/server";
import { db } from "@/lib/supabase/admin";
import { eventByCode } from "@/lib/engine/data";
import { broadcast } from "@/lib/engine/broadcast";
import { newPin, normaliseTeamName, teamNameProblem } from "@/lib/names";
import { rateLimit } from "@/lib/rate-limit";

const Body = z.object({ code: z.string().min(4).max(8), name: z.string().max(60), useGoogle: z.boolean().optional() });

export const POST = handle(async (req: Request) => {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (!rateLimit(`register:${ip}`, 10, 60_000)) throw new HttpError(429, "Too many attempts, wait a minute");

  const b = Body.parse(await body(req));
  const ev = await eventByCode(b.code);
  if (ev.status === "finished") throw new HttpError(409, "This event has finished");

  const user = b.useGoogle ? await getGoogleUser() : null;
  if (b.useGoogle && !user) throw new HttpError(401, "Google sign-in expired, please sign in again");

  if (user) {
    const { data: existing } = await db()
      .from("teams").select("id, name").eq("event_id", ev.id).eq("captain_user_id", user.id).maybeSingle();
    if (existing) {
      await setTeamCookie(existing.id, ev.id);
      return json({ team: existing, pin: null, rejoined: true });
    }
  }

  const name = normaliseTeamName(b.name);
  const problem = teamNameProblem(name);
  if (problem) throw new HttpError(400, problem);

  const pin = newPin();
  const pin_hash = await bcrypt.hash(pin, 10);
  const { data, error } = await db()
    .from("teams")
    .insert({ event_id: ev.id, name, pin_hash, captain_user_id: user?.id ?? null, captain_email: user?.email?.toLowerCase() ?? null })
    .select("id, name")
    .single();
  if (error?.code === "23505") throw new HttpError(409, "That team name is taken in this event");
  if (error) throw error;

  await setTeamCookie(data.id, ev.id);
  void broadcast(ev.code, "leaderboard", { throttle: true });
  return json({ team: data, pin });
}, { mutating: true });
